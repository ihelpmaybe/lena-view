/**
 * Drawing tool classifications, anchor helpers, transforms, and range measurement stats.
 */
import type { ChartPoint, Drawing, DrawingKind } from "../chart/types.ts";
import { encodeAnnotationText } from "./annotationTools.ts";
import { defaultGlyphForTool } from "./annotationGlyphs.ts";

/** P0 TV-parity set shipped in INFRA-D1-p0-draw-tools. */
export const P0_DRAW_TOOLS = ["ray", "extended", "horz", "horzRay", "fibRetrace"] as const;

/** Rank-2 line tools — one chart click places the drawing. */
export const ONE_CLICK_DRAW_KINDS = [
  "horz",
  "horzRay",
  "vert",
  "crossLine",
  "text",
] as const satisfies readonly DrawingKind[];

export type OneClickDrawKind = (typeof ONE_CLICK_DRAW_KINDS)[number];

export function isOneClickDrawKind(kind: DrawingKind): kind is OneClickDrawKind {
  return (ONE_CLICK_DRAW_KINDS as readonly DrawingKind[]).includes(kind);
}

/** One-click arrow glyphs (kind `arrow`; variant stored in `Drawing.text`). */
export const ARROW_ONE_CLICK_TOOL_IDS = [
  "arrowMarker",
  "arrowMarkUp",
  "arrowMarkDown",
  "arrowMarkLeft",
  "arrowMarkRight",
  "flag",
] as const;

export function isArrowOneClickTool(tool: string): boolean {
  return (ARROW_ONE_CLICK_TOOL_IDS as readonly string[]).includes(tool);
}

export function arrowMarkerVariant(
  tool: string,
): "marker" | "up" | "down" | "left" | "right" | "flag" {
  if (tool === "arrowMarkUp") return "up";
  if (tool === "arrowMarkDown") return "down";
  if (tool === "arrowMarkLeft") return "left";
  if (tool === "arrowMarkRight") return "right";
  if (tool === "flag") return "flag";
  return "marker";
}

export function isCalloutTool(tool: string): boolean {
  return tool === "callout";
}

export function defaultAnnotationText(tool: string): string {
  switch (tool) {
    case "note":
      return "Note";
    case "callout":
      return "Callout";
    case "priceNote":
      return "Price";
    case "signpost":
      return "Signpost";
    case "emoji":
    case "sticker":
    case "icon":
      return encodeAnnotationText(tool, defaultGlyphForTool(tool));
    default:
      return "Text";
  }
}

/** Ignore chart click after pointer moves farther than this — pan/zoom drag, not place. */
export const CLICK_DRAG_CANCEL_PX = 12;

export function clickWasDrag(
  press: { x: number; y: number } | null,
  ev: { clientX: number; clientY: number } | null | undefined,
  threshold = CLICK_DRAG_CANCEL_PX,
): boolean {
  if (!press || !ev) return false;
  return Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > threshold;
}

/** Two-click bounding-box shapes (corner anchors). */
export const TWO_CLICK_SHAPE_KINDS = [
  "rect",
  "rotatedRect",
  "ellipse",
  "triangle",
  "curve",
  "arc",
  "doubleCurve",
] as const satisfies readonly DrawingKind[];

/** Polyline and Path: multiple clicks, finished by clicking the last point, Enter, or double-click. */
export const POLYLINE_DRAW_KINDS = ["polyline", "path"] as const satisfies readonly DrawingKind[];

export type PolylineDrawKind = (typeof POLYLINE_DRAW_KINDS)[number];

export function isPolylineDrawKind(kind: DrawingKind): kind is PolylineDrawKind {
  return (POLYLINE_DRAW_KINDS as readonly DrawingKind[]).includes(kind);
}

/** Freehand brush / highlighter — drag stroke on chart (not click-to-place). */
export const FREEHAND_DRAW_TOOLS = ["highlighter", "brush"] as const;

export function isFreehandDrawTool(tool: string): boolean {
  return (FREEHAND_DRAW_TOOLS as readonly string[]).includes(tool);
}

/** Min screen px between freehand samples. */
export const FREEHAND_SAMPLE_PX = 6;

/** Three-click tools (Fib Extension · channels · pitchfork). */
export const THREE_CLICK_DRAW_KINDS = [
  "fibExt",
  "parallel",
  "fibChannel",
  "pitchfork",
  "pitchfan",
  "projection",
] as const satisfies readonly DrawingKind[];

export type ThreeClickDrawKind = (typeof THREE_CLICK_DRAW_KINDS)[number];

export function isThreeClickDrawKind(kind: DrawingKind): kind is ThreeClickDrawKind {
  return (THREE_CLICK_DRAW_KINDS as readonly DrawingKind[]).includes(kind);
}

/** Cursor tools that select / move drawings (not place). */
export const PICK_DRAW_TOOLS = ["cursor", "cross", "dot"] as const;

export function isPickDrawTool(tool: string): boolean {
  return (PICK_DRAW_TOOLS as readonly string[]).includes(tool);
}

export function drawingVertices(d: Pick<Drawing, "a" | "b" | "points" | "kind">): ChartPoint[] {
  if (
    (d.kind === "fibExt" ||
      d.kind === "parallel" ||
      d.kind === "fibChannel" ||
      d.kind === "pitchfork" ||
      d.kind === "pitchfan") &&
    d.points &&
    d.points.length >= 3
  ) {
    return d.points;
  }
  if (d.kind === "highlight" && d.points && d.points.length >= 2) return d.points;
  if (d.points && d.points.length >= 2) return d.points;
  return [d.a, d.b];
}

type BarSpan = { high: number; low: number };

/** Second anchor for a vertical line — same time as click, price at series low. */
export function vertSecondAnchor(click: ChartPoint, bars: BarSpan[]): ChartPoint {
  if (!bars.length) return click;
  let lo = click.price;
  for (const b of bars) {
    if (Number.isFinite(b.low)) lo = Math.min(lo, b.low);
  }
  return { time: click.time, price: lo };
}

/** Second anchor for horizontal line / ray — same price, time at last bar. */
export function horzSecondAnchor(
  click: ChartPoint,
  bars: { time: ChartPoint["time"] }[],
): ChartPoint {
  const last = bars[bars.length - 1];
  return { time: (last?.time ?? click.time) as ChartPoint["time"], price: click.price };
}

export function cloneDrawing(d: Drawing): Drawing {
  return {
    ...d,
    a: { ...d.a },
    b: { ...d.b },
    points: d.points?.map((p) => ({ ...p })),
  };
}

/** Shift every anchor by time (seconds) and price delta. */
export function offsetDrawing(d: Drawing, dTimeSec: number, dPrice: number): Drawing {
  if (!Number.isFinite(dTimeSec) || !Number.isFinite(dPrice)) {
    return cloneDrawing(d);
  }
  const shift = (p: ChartPoint): ChartPoint => ({
    time: ((p.time as number) + dTimeSec) as ChartPoint["time"],
    price: p.price + dPrice,
  });
  return {
    ...d,
    a: shift(d.a),
    b: shift(d.b),
    points: d.points?.map(shift),
  };
}

export const DRAWING_SESSION_NOTE =
  "Drawings persist for the browser session in desk state; reload clears them.";

export type MeasureRangeStats = {
  barCount: number;
  durationLabel: string;
  priceDelta: number;
  pctChange: number;
  priceLine: string;
  pctLine: string;
  timeLine: string;
};

function formatMeasureDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return "0s";
  const sec = Math.max(0, Math.round(seconds));
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.round(sec / 60)}m`;
  if (sec < 86_400) {
    const h = Math.floor(sec / 3600);
    const m = Math.round((sec % 3600) / 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(sec / 86_400);
  const h = Math.round((sec % 86_400) / 3600);
  return h > 0 ? `${d}d ${h}h` : `${d}d`;
}

/** Signed price delta for measure labels (not raw anchor prices). */
export function formatMeasurePriceDelta(delta: number): string {
  if (!Number.isFinite(delta)) return "—";
  const sign = delta >= 0 ? "+" : "−";
  const abs = Math.abs(delta);
  if (abs >= 1000) {
    return `${sign}${abs.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }
  if (abs >= 1) return `${sign}${abs.toFixed(2)}`;
  if (abs >= 0.0001) return `${sign}${abs.toFixed(4)}`;
  return `${sign}${abs.toPrecision(3)}`;
}

/** Stats from chart time/price anchors — not screen pixels. */
export function measureRangeStats(
  a: ChartPoint,
  b: ChartPoint,
  bars: { time: ChartPoint["time"] }[],
): MeasureRangeStats {
  const ta = Number(a.time);
  const tb = Number(b.time);
  const t0 = Number.isFinite(ta) && Number.isFinite(tb) ? Math.min(ta, tb) : 0;
  const t1 = Number.isFinite(ta) && Number.isFinite(tb) ? Math.max(ta, tb) : 0;
  let barCount = 0;
  for (const bar of bars) {
    const t = Number(bar.time);
    if (Number.isFinite(t) && t >= t0 && t <= t1) barCount++;
  }
  if (barCount < 1) barCount = 1;

  const durationLabel = formatMeasureDuration(t1 - t0);
  const priceDelta =
    Number.isFinite(a.price) && Number.isFinite(b.price) ? b.price - a.price : 0;
  const pctChange =
    Number.isFinite(a.price) && a.price !== 0 ? (priceDelta / a.price) * 100 : 0;
  const pctSign = pctChange >= 0 ? "+" : "−";

  return {
    barCount,
    durationLabel,
    priceDelta,
    pctChange,
    priceLine: formatMeasurePriceDelta(priceDelta),
    pctLine: `${pctSign}${Math.abs(pctChange).toFixed(2)}%`,
    timeLine: `${barCount} bars · ${durationLabel}`,
  };
}
