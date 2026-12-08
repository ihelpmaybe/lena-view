/**
 * Drawing helpers — session scope only (React desk state; no cloud sync).
 * Chart coordinates: time + price on `Drawing` from `../chart/types`.
 */
import {
  FIB_LEVELS,
  type ChartPoint,
  type Drawing,
  type DrawingKind,
  type ScreenPoint,
} from "../chart/types.ts";
import { parsePatternDrawingText } from "./patternTools.ts";
import {
  annotationObjectTreeLabel,
  parseAnnotationText,
} from "./annotationTools.ts";
import {
  arcScreenSamples,
  curveScreenSamples,
  doubleCurveScreenSamples,
  hitTestPolylinePath,
  hitTestRotatedRect,
} from "./shapeGeometry.ts";
import {
  SPATIAL_INDEX_MIN_DRAWINGS,
  spatialPickCandidates,
} from "./drawingSpatialIndex.ts";
import { encodeAnnotationText } from "./annotationTools.ts";
import { defaultGlyphForTool } from "./annotationGlyphs.ts";
import {
  channelVariantLabel,
  disjointChannelRails,
  flatTopChannelRails,
  parseChannelVariant,
  parseFibTimeVariant,
  parsePitchforkVariant,
  pitchforkVariantLabel,
  fibTimeVariantLabel,
  type PitchforkVariant,
} from "./channelTools.ts";

export type { Drawing, DrawingKind } from "../chart/types.ts";
export {
  FIB_EXTENSION_LEVELS,
  FIB_LEVELS,
  newDrawingId,
} from "../chart/types.ts";

/** P0 TV-parity set shipped in INFRA-D1-p0-draw-tools. */
export const P0_DRAW_TOOLS = ["ray", "extended", "horz", "horzRay", "fibRetrace"] as const;

/** Rank-2 line tools — one chart click places the drawing. */
export const ONE_CLICK_DRAW_KINDS = ["horz", "horzRay", "vert", "crossLine", "text"] as const satisfies readonly DrawingKind[];

/** Tool ids that place a single-click text annotation (not two-click trend). */
export const TEXT_ANNOTATION_TOOL_IDS = [
  "text",
  "note",
  "anchoredText",
  "priceNote",
  "signpost",
  "emoji",
  "sticker",
  "icon",
] as const;

/** One-click arrow glyphs (kind `arrow`; variant stored in `Drawing.text`). */
export const ARROW_ONE_CLICK_TOOL_IDS = [
  "arrowMarker",
  "arrowMarkUp",
  "arrowMarkDown",
  "flag",
] as const;

export function isArrowOneClickTool(tool: string): boolean {
  return (ARROW_ONE_CLICK_TOOL_IDS as readonly string[]).includes(tool);
}

export function arrowMarkerVariant(tool: string): "marker" | "up" | "down" | "flag" {
  if (tool === "arrowMarkUp") return "up";
  if (tool === "arrowMarkDown") return "down";
  if (tool === "flag") return "flag";
  return "marker";
}

export function isCalloutTool(tool: string): boolean {
  return tool === "callout";
}

/** Ignore chart click after pointer moves farther than this — pan/zoom drag, not place. */
export const CLICK_DRAG_CANCEL_PX = 12;

/** Fib time-zone vertical spacing (standard set + common extensions). */
export const FIB_TIME_LEVELS = [...FIB_LEVELS, 1.618, 2.618, 3.618, 4.236] as const;

/** Screen X positions for Fib Time Zone verticals (origin→end = one period). */
export function fibTimezoneScreenLineXs(origin: ScreenPoint, end: ScreenPoint): number[] {
  const dx = end.x - origin.x;
  if (Math.abs(dx) < 0.5) return [];
  const xs: number[] = [];
  for (let band = -4; band <= 16; band++) {
    for (const lv of FIB_TIME_LEVELS) {
      xs.push(origin.x + dx * (band + lv));
    }
  }
  return xs;
}

/** Trend-based fib time: verticals at fib spacing along A→B length (projected to X). */
export function trendBasedFibTimeScreenLineXs(origin: ScreenPoint, end: ScreenPoint): number[] {
  const dx = end.x - origin.x;
  const dy = end.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return [];
  const ux = dx / len;
  const xs: number[] = [];
  for (let band = -3; band <= 12; band++) {
    for (const lv of FIB_TIME_LEVELS) {
      const along = (band + lv) * len;
      xs.push(origin.x + ux * along);
    }
  }
  return xs;
}

export function fibTimeScreenLineXs(
  origin: ScreenPoint,
  end: ScreenPoint,
  variant: "timezone" | "trendBased" = "timezone",
): number[] {
  return variant === "trendBased"
    ? trendBasedFibTimeScreenLineXs(origin, end)
    : fibTimezoneScreenLineXs(origin, end);
}

/** Screen X positions for repeating time-cycle vertical lines (origin + one period). */
export function timeCycleScreenLineXs(origin: ScreenPoint, period: ScreenPoint): number[] {
  const dx = period.x - origin.x;
  if (Math.abs(dx) < 0.5) return [];
  const xs: number[] = [];
  for (let k = -24; k <= 56; k++) {
    xs.push(origin.x + k * dx);
  }
  return xs;
}

/** Screen Y positions for repeating cyclic horizontal lines (origin + one period). */
export function cyclicLinesScreenLineYs(origin: ScreenPoint, period: ScreenPoint): number[] {
  const dy = period.y - origin.y;
  if (Math.abs(dy) < 0.5) return [];
  const ys: number[] = [];
  for (let k = -24; k <= 56; k++) {
    ys.push(origin.y + k * dy);
  }
  return ys;
}

export function isTextAnnotationTool(tool: string): boolean {
  return (TEXT_ANNOTATION_TOOL_IDS as readonly string[]).includes(tool);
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

export type OneClickDrawKind = (typeof ONE_CLICK_DRAW_KINDS)[number];

export function isOneClickDrawKind(kind: DrawingKind): kind is OneClickDrawKind {
  return (ONE_CLICK_DRAW_KINDS as readonly DrawingKind[]).includes(kind);
}

/** Polyline: multi-click then Enter/double-click. Path: two-click segment (or stored as 2-point path). */
export const POLYLINE_DRAW_KINDS = ["polyline", "path"] as const satisfies readonly DrawingKind[];

export type PolylineDrawKind = (typeof POLYLINE_DRAW_KINDS)[number];

export function isPolylineDrawKind(kind: DrawingKind): kind is PolylineDrawKind {
  return (POLYLINE_DRAW_KINDS as readonly DrawingKind[]).includes(kind);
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

/** Freehand brush / highlighter — drag stroke on chart (not click-to-place). */
export const FREEHAND_DRAW_TOOLS = ["highlighter", "brush"] as const;

export function isFreehandDrawTool(tool: string): boolean {
  return (FREEHAND_DRAW_TOOLS as readonly string[]).includes(tool);
}

/** Min screen px between freehand samples. */
export const FREEHAND_SAMPLE_PX = 6;

/** Fibonacci spiral polyline in screen space (golden growth from center toward edge). */
export function fibSpiralScreenPoints(
  center: ScreenPoint,
  edge: ScreenPoint,
  steps = 72,
): ScreenPoint[] {
  const r0 = Math.max(4, Math.hypot(edge.x - center.x, edge.y - center.y));
  const theta0 = Math.atan2(edge.y - center.y, edge.x - center.x);
  const growth = (1 + Math.sqrt(5)) / 2;
  const pts: ScreenPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const theta = theta0 + t * Math.PI * 2.2;
    const r = r0 * Math.pow(growth, t * 0.22 - 0.05);
    pts.push({
      x: center.x + r * Math.cos(theta),
      y: center.y + r * Math.sin(theta),
    });
  }
  return pts;
}

/** Fib wedge: rays from apex through Fib subdivisions of the A→B angle span. */
export function fibWedgeSegments(
  apex: ScreenPoint,
  edge: ScreenPoint,
): [ScreenPoint, ScreenPoint][] {
  const base = Math.atan2(edge.y - apex.y, edge.x - apex.x);
  const span = Math.PI / 3;
  const rays: [ScreenPoint, ScreenPoint][] = [];
  for (const lv of FIB_LEVELS) {
    const ang = base - span / 2 + span * lv;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    rays.push([
      { x: apex.x, y: apex.y },
      { x: apex.x + ux * 5000, y: apex.y + uy * 5000 },
    ]);
  }
  return rays;
}

/** Sine wave between two screen anchors (cycles scale with horizontal distance). */
export function sineLineScreenPoints(
  a: ScreenPoint,
  b: ScreenPoint,
  steps = 56,
): ScreenPoint[] {
  const dx = b.x - a.x;
  const cycles = Math.max(1, Math.round(Math.abs(dx) / 80));
  const midY = (a.y + b.y) / 2;
  const amp = Math.max(12, Math.abs(b.y - a.y) * 0.5, Math.abs(dx) * 0.08);
  const pts: ScreenPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + dx * t;
    const y = midY + amp * Math.sin(t * cycles * Math.PI * 2);
    pts.push({ x, y });
  }
  return pts;
}

/** SVG path for a pie sector: center `apex`, rim point `rim` (0 rad → rim angle). */
export function sectorSvgPath(apex: ScreenPoint, rim: ScreenPoint): string {
  const r = Math.max(4, Math.hypot(rim.x - apex.x, rim.y - apex.y));
  const ang2 = Math.atan2(rim.y - apex.y, rim.x - apex.x);
  const x1 = apex.x + r;
  const y1 = apex.y;
  const large = Math.abs(ang2) > Math.PI ? 1 : 0;
  const sweep = ang2 >= 0 ? 1 : 0;
  return `M ${apex.x} ${apex.y} L ${x1} ${y1} A ${r} ${r} 0 ${large} ${sweep} ${rim.x} ${rim.y} Z`;
}

/** Extension level price: anchor C + (B − A) × ratio (trend-based Fib). */
export function fibExtensionPrice(
  a: ChartPoint,
  b: ChartPoint,
  c: ChartPoint,
  level: number,
): number {
  return c.price + (b.price - a.price) * level;
}

/** Three-click tools (Fib Extension · channels · pitchfork). */
export const THREE_CLICK_DRAW_KINDS = [
  "fibExt",
  "parallel",
  "fibChannel",
  "pitchfork",
  "pitchfan",
] as const satisfies readonly DrawingKind[];

export type ThreeClickDrawKind = (typeof THREE_CLICK_DRAW_KINDS)[number];

export function isThreeClickDrawKind(kind: DrawingKind): kind is ThreeClickDrawKind {
  return (THREE_CLICK_DRAW_KINDS as readonly DrawingKind[]).includes(kind);
}

type BarSpan = { high: number; low: number };

/** Second anchor for a vertical line — same time as click, price at series low. */
export function vertSecondAnchor(click: ChartPoint, bars: BarSpan[]): ChartPoint {
  if (!bars.length) return click;
  let lo = click.price;
  for (const b of bars) lo = Math.min(lo, b.low);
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
  const t0 = Math.min(Number(a.time), Number(b.time));
  const t1 = Math.max(Number(a.time), Number(b.time));
  let barCount = 0;
  for (const bar of bars) {
    const t = Number(bar.time);
    if (t >= t0 && t <= t1) barCount++;
  }
  if (barCount < 1) barCount = 1;

  const durationLabel = formatMeasureDuration(t1 - t0);
  const priceDelta = b.price - a.price;
  const pctChange = a.price !== 0 ? (priceDelta / a.price) * 100 : 0;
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

const INF_LEN = 5000;

export function segmentAt(a: ScreenPoint, b: ScreenPoint, bothWays: boolean): [ScreenPoint, ScreenPoint] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  if (bothWays) {
    return [
      { x: a.x - ux * INF_LEN, y: a.y - uy * INF_LEN },
      { x: a.x + ux * INF_LEN, y: a.y + uy * INF_LEN },
    ];
  }
  return [a, { x: a.x + ux * INF_LEN, y: a.y + uy * INF_LEN }];
}

/** Squared distance from screen point to line segment (for pick / hit-test). */
export function distSqToSegment(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    const ex = p.x - a.x;
    const ey = p.y - a.y;
    return ex * ex + ey * ey;
  }
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const qx = a.x + t * dx;
  const qy = a.y + t * dy;
  const ex = p.x - qx;
  const ey = p.y - qy;
  return ex * ex + ey * ey;
}

const HIT_PX = 10;

/** Screen offset from line A→B to point C (parallel channel width). */
export function parallelChannelOffset(a: ScreenPoint, b: ScreenPoint, c: ScreenPoint): ScreenPoint {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return { x: c.x - a.x, y: c.y - a.y };
  let t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  return { x: c.x - px, y: c.y - py };
}

/** Point on a fib channel rail at level t ∈ [0,1] (0 = base A→B, 1 = opposite rail). */
export function fibChannelRailPoint(
  sa: ScreenPoint,
  sb: ScreenPoint,
  off: ScreenPoint,
  t: number,
  end: "a" | "b",
): ScreenPoint {
  const base = end === "a" ? sa : sb;
  return { x: base.x + off.x * t, y: base.y + off.y * t };
}

export type PitchforkTines = {
  median: [ScreenPoint, ScreenPoint];
  upper: [ScreenPoint, ScreenPoint];
  lower: [ScreenPoint, ScreenPoint];
};

function infiniteRayThrough(pt: ScreenPoint, ux: number, uy: number): [ScreenPoint, ScreenPoint] {
  return [
    { x: pt.x - ux * INF_LEN, y: pt.y - uy * INF_LEN },
    { x: pt.x + ux * INF_LEN, y: pt.y + uy * INF_LEN },
  ];
}

/** Pitchfork variants: Andrews (default), Schiff, Modified Schiff, Inside. */
export function pitchforkTineSegments(
  p0: ScreenPoint,
  p1: ScreenPoint,
  p2: ScreenPoint,
  variant: PitchforkVariant = "andrews",
): PitchforkTines {
  const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  let origin = mid;
  let target = p2;
  if (variant === "schiff") {
    target = {
      x: mid.x + (p2.x - mid.x) * 0.5,
      y: mid.y + (p2.y - mid.y) * 0.5,
    };
  } else if (variant === "modifiedSchiff") {
    origin = {
      x: mid.x + (p2.x - mid.x) * 0.5,
      y: mid.y + (p2.y - mid.y) * 0.5,
    };
    target = p2;
  }
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  if (variant === "inside") {
    const forkJoin = {
      x: mid.x + (p2.x - mid.x) * 0.65,
      y: mid.y + (p2.y - mid.y) * 0.65,
    };
    return {
      median: [mid, p2],
      upper: [p1, forkJoin],
      lower: [p0, forkJoin],
    };
  }

  return {
    median: infiniteRayThrough(origin, ux, uy),
    upper: infiniteRayThrough(p1, ux, uy),
    lower: infiniteRayThrough(p0, ux, uy),
  };
}

/** Max radius for Fib Circles: center at `center`, edge at `edge`. */
export function fibCirclesMaxRadius(center: ScreenPoint, edge: ScreenPoint): number {
  return Math.hypot(edge.x - center.x, edge.y - center.y);
}

/** Fib speed resistance arcs — quadrant arcs at each FIB level × radius (center → edge). */
export function fibSpeedArcsSvgPaths(center: ScreenPoint, edge: ScreenPoint): string[] {
  const rMax = Math.max(4, Math.hypot(edge.x - center.x, edge.y - center.y));
  const ang0 = Math.atan2(edge.y - center.y, edge.x - center.x);
  const ang1 = ang0 + Math.PI / 2;
  const paths: string[] = [];
  for (const lv of FIB_LEVELS) {
    if (lv < 1e-6) continue;
    const r = lv * rMax;
    const x0 = center.x + r * Math.cos(ang0);
    const y0 = center.y + r * Math.sin(ang0);
    const x1 = center.x + r * Math.cos(ang1);
    const y1 = center.y + r * Math.sin(ang1);
    const large = 0;
    paths.push(`M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`);
  }
  return paths;
}

/** Fib Speed Resistance Fan — 2-click fan (horizontal base at apex Y, rays via FIB_LEVELS). */
export function fibSpeedFanSegments(
  apex: ScreenPoint,
  corner: ScreenPoint,
): [ScreenPoint, ScreenPoint][] {
  const x0 = Math.min(apex.x, corner.x);
  const x1 = Math.max(apex.x, corner.x);
  return pitchfanFanSegments({ x: x0, y: apex.y }, { x: x1, y: apex.y }, corner);
}

/** Trend angle in degrees from horizontal (screen Y down). */
export function trendAngleDegrees(a: ScreenPoint, b: ScreenPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return 0;
  const rad = Math.atan2(-dy, dx);
  return Math.round(((rad * 180) / Math.PI) * 10) / 10;
}

/** Pitchfan: rays from apex through Fib divisions of baseline P0→P1. */
export function pitchfanFanSegments(
  p0: ScreenPoint,
  p1: ScreenPoint,
  apex: ScreenPoint,
): [ScreenPoint, ScreenPoint][] {
  const rays: [ScreenPoint, ScreenPoint][] = [];
  for (const lv of FIB_LEVELS) {
    const bx = p0.x + (p1.x - p0.x) * lv;
    const by = p0.y + (p1.y - p0.y) * lv;
    const dx = bx - apex.x;
    const dy = by - apex.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    rays.push([
      { x: apex.x - ux * INF_LEN, y: apex.y - uy * INF_LEN },
      { x: apex.x + ux * INF_LEN, y: apex.y + uy * INF_LEN },
    ]);
  }
  return rays;
}

/** Classic Gann fan slopes (price/time style) as dx:dy ratios from apex→corner. */
export const GANN_FAN_RATIOS = [
  [1, 8],
  [1, 4],
  [1, 3],
  [1, 2],
  [1, 1],
  [2, 1],
  [3, 1],
  [4, 1],
  [8, 1],
] as const;

/** Gann Fan: rays from `a` through the rectangle toward `b`. */
export function gannFanSegments(a: ScreenPoint, b: ScreenPoint): [ScreenPoint, ScreenPoint][] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rays: [ScreenPoint, ScreenPoint][] = [];
  for (const [rx, ry] of GANN_FAN_RATIOS) {
    const sx = dx * (rx / Math.max(rx, ry));
    const sy = dy * (ry / Math.max(rx, ry));
    const len = Math.hypot(sx, sy) || 1;
    const ux = sx / len;
    const uy = sy / len;
    rays.push([
      { x: a.x, y: a.y },
      { x: a.x + ux * INF_LEN, y: a.y + uy * INF_LEN },
    ]);
  }
  return rays;
}

/** Gann Box / Square grid lines inside axis-aligned bbox (screen). */
export function gannBoxGridLines(
  a: ScreenPoint,
  b: ScreenPoint,
  divisions = 4,
  square = false,
): [ScreenPoint, ScreenPoint][] {
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  let y0 = Math.min(a.y, b.y);
  let y1 = Math.max(a.y, b.y);
  if (square) {
    const side = Math.max(x1 - x0, y1 - y0);
    y1 = y0 + side;
  }
  const lines: [ScreenPoint, ScreenPoint][] = [];
  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    lines.push([
      { x, y: y0 },
      { x, y: y1 },
    ]);
    lines.push([
      { x: x0, y },
      { x: x1, y },
    ]);
  }
  return lines;
}

/** Whether `(x,y)` in overlay pixels hits a placed drawing (screen-projected anchors). */
/** Cursor tools that select / move drawings (not place). */
export const PICK_DRAW_TOOLS = ["cursor", "cross", "dot"] as const;

export function isPickDrawTool(tool: string): boolean {
  return (PICK_DRAW_TOOLS as readonly string[]).includes(tool);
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

type DrawProject = (
  d: Drawing,
) => { a: ScreenPoint; b: ScreenPoint; verts?: ScreenPoint[] } | null;

/** Top-most drawing under overlay `(x,y)` pixels. */
export function pickDrawingAt(
  drawings: Drawing[],
  x: number,
  y: number,
  project: DrawProject,
): string | null {
  const indexed =
    drawings.length > SPATIAL_INDEX_MIN_DRAWINGS
      ? [...new Set(spatialPickCandidates(drawings, x, y, project))].sort((a, b) => b - a)
      : null;
  // Empty spatial buckets → fall back to full reverse scan (never skip picks).
  const scan =
    indexed && indexed.length > 0
      ? indexed
      : Array.from({ length: drawings.length }, (_, k) => drawings.length - 1 - k);
  for (const i of scan) {
    const d = drawings[i];
    const pr = project(d);
    if (!pr) continue;
    if (hitTestDrawing(d.kind, pr.a, pr.b, x, y, pr.verts, d.text)) return d.id;
  }
  return null;
}

const ARROW_MARKER_TEXT = new Set(["marker", "up", "down", "flag"]);

export function hitTestDrawing(
  kind: DrawingKind,
  a: ScreenPoint,
  b: ScreenPoint,
  x: number,
  y: number,
  screenVerts?: ScreenPoint[],
  text?: string,
): boolean {
  const p = { x, y };
  const thresh = HIT_PX * HIT_PX;

  if (kind === "arrow" && text && ARROW_MARKER_TEXT.has(text)) {
    const ex = p.x - a.x;
    const ey = p.y - a.y;
    return ex * ex + ey * ey <= (HIT_PX + 6) * (HIT_PX + 6);
  }
  if (kind === "callout") {
    const label = text ?? "Callout";
    const w = Math.min(280, Math.max(48, label.length * 7.2 + 16));
    const bx = b.x - 2;
    const by = b.y - 16;
    const inBubble = x >= bx && x <= bx + w && y >= by && y <= by + 22;
    if (inBubble) return true;
    return distSqToSegment(p, a, b) <= thresh;
  }

  if (kind === "polyline" || kind === "path") {
    const verts = screenVerts && screenVerts.length >= 2 ? screenVerts : [a, b];
    for (let i = 0; i < verts.length - 1; i++) {
      if (distSqToSegment(p, verts[i], verts[i + 1]) <= thresh) return true;
    }
    const pattern = parsePatternDrawingText(text);
    if (pattern?.tool === "headShoulders") {
      // 7-pt guide: neck N1–N2; legacy 5-pt: L–R
      if (verts.length >= 7) {
        if (distSqToSegment(p, verts[2], verts[4]) <= thresh) return true;
      } else if (verts.length >= 4) {
        if (distSqToSegment(p, verts[1], verts[3]) <= thresh) return true;
      }
    }
    if (pattern?.tool === "timeCycles" && verts.length >= 2) {
      for (const lx of timeCycleScreenLineXs(verts[0], verts[1])) {
        if (Math.abs(x - lx) <= HIT_PX) return true;
      }
      if (distSqToSegment(p, verts[0], verts[1]) <= thresh) return true;
      return false;
    }
    if (pattern?.tool === "cyclicLines" && verts.length >= 2) {
      for (const ly of cyclicLinesScreenLineYs(verts[0], verts[1])) {
        if (Math.abs(y - ly) <= HIT_PX) return true;
      }
      if (distSqToSegment(p, verts[0], verts[1]) <= thresh) return true;
      return false;
    }
    return false;
  }

  if (kind === "horz") {
    const x0 = Math.min(a.x, b.x) - HIT_PX;
    const x1 = Math.max(a.x, b.x) + HIT_PX;
    return Math.abs(y - a.y) <= HIT_PX && x >= x0 && x <= x1;
  }
  if (kind === "horzRay") {
    return Math.abs(y - a.y) <= HIT_PX && x >= a.x - HIT_PX;
  }
  if (kind === "vert" || kind === "tweet") {
    return Math.abs(x - a.x) <= HIT_PX;
  }
  if (kind === "crossLine") {
    return Math.abs(x - a.x) <= HIT_PX || Math.abs(y - a.y) <= HIT_PX;
  }
  if (kind === "ray") {
    const [, end] = segmentAt(a, b, false);
    return distSqToSegment(p, a, end) <= thresh;
  }
  if (kind === "extended") {
    const [p0, p1] = segmentAt(a, b, true);
    return distSqToSegment(p, p0, p1) <= thresh;
  }
  if (kind === "fib") {
    if (distSqToSegment(p, a, b) <= thresh) return true;
    for (const lv of [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]) {
      const fy = a.y + (b.y - a.y) * lv;
      if (Math.abs(y - fy) <= HIT_PX && x >= Math.min(a.x, b.x) - 24) return true;
    }
    return false;
  }
  if (kind === "fibExt") {
    const verts = screenVerts && screenVerts.length >= 3 ? screenVerts : null;
    if (!verts) return distSqToSegment(p, a, b) <= thresh;
    const [sa, sb, sc] = verts;
    if (distSqToSegment(p, sa, sb) <= thresh) return true;
    if (distSqToSegment(p, sb, sc) <= thresh) return true;
    const leg = sb.y - sa.y;
    const x0 = Math.min(sa.x, sb.x, sc.x) - 24;
    for (const lv of [0, 0.618, 1, 1.618, 2.618]) {
      const fy = sc.y + leg * lv;
      if (Math.abs(y - fy) <= HIT_PX && x >= x0) return true;
    }
    return false;
  }
  if (kind === "rotatedRect") {
    return hitTestRotatedRect(p, a, b, HIT_PX);
  }
  if (kind === "curve") {
    return hitTestPolylinePath(p, curveScreenSamples(a, b), thresh);
  }
  if (kind === "arc") {
    return hitTestPolylinePath(p, arcScreenSamples(a, b), thresh);
  }
  if (kind === "doubleCurve") {
    return hitTestPolylinePath(p, doubleCurveScreenSamples(a, b), thresh);
  }
  if (kind === "rect" || kind === "measure" || kind === "vpFixed") {
    const x0 = Math.min(a.x, b.x) - HIT_PX;
    const x1 = Math.max(a.x, b.x) + HIT_PX;
    const y0 = Math.min(a.y, b.y) - HIT_PX;
    const y1 = Math.max(a.y, b.y) + HIT_PX;
    return x >= x0 && x <= x1 && y >= y0 && y <= y1;
  }
  if (kind === "vpAnchored") {
    return Math.abs(x - a.x) <= HIT_PX;
  }
  if (kind === "ellipse") {
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const rx = Math.abs(b.x - a.x) / 2 + HIT_PX;
    const ry = Math.abs(b.y - a.y) / 2 + HIT_PX;
    if (rx < 1 || ry < 1) {
      const ex = x - cx;
      const ey = y - cy;
      return ex * ex + ey * ey <= thresh;
    }
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    return nx * nx + ny * ny <= 1;
  }
  if (kind === "triangle") {
    const midX = (a.x + b.x) / 2;
    const top = { x: midX, y: Math.min(a.y, b.y) };
    const br = { x: b.x, y: Math.max(a.y, b.y) };
    const bl = { x: a.x, y: Math.max(a.y, b.y) };
    return pointInTri(p, top, br, bl);
  }
  if (kind === "text") {
    const parsed = parseAnnotationText(text);
    const variant = parsed?.variant ?? (text === "Note" ? "note" : "text");
    if (variant === "signpost") {
      return x >= a.x - 8 && x <= a.x + 200 && y >= a.y - 64 && y <= a.y + 12;
    }
    if (variant === "anchoredText") {
      return x >= a.x - 6 && x <= a.x + 220 && y >= a.y - 22 && y <= a.y + 28;
    }
    return x >= a.x - 6 && x <= a.x + 220 && y >= a.y - 22 && y <= a.y + 8;
  }
  if (kind === "parallel") {
    const chVar = parseChannelVariant(text);
    const verts = screenVerts && screenVerts.length >= 2 ? screenVerts : null;
    if (chVar === "disjoint" && verts && verts.length >= 4) {
      const rails = disjointChannelRails(verts);
      if (!rails) return false;
      return (
        distSqToSegment(p, rails[0][0], rails[0][1]) <= thresh ||
        distSqToSegment(p, rails[1][0], rails[1][1]) <= thresh
      );
    }
    if (chVar === "flatTop" && verts && verts.length >= 3) {
      const [sa, sb, sc] = verts;
      const rails = flatTopChannelRails(sa, sb, sc);
      return (
        distSqToSegment(p, rails[0][0], rails[0][1]) <= thresh ||
        distSqToSegment(p, rails[1][0], rails[1][1]) <= thresh
      );
    }
    if (!verts || verts.length < 3) return distSqToSegment(p, a, b) <= thresh;
    const [sa, sb, sc] = verts;
    const off = parallelChannelOffset(sa, sb, sc);
    const a2 = { x: sa.x + off.x, y: sa.y + off.y };
    const b2 = { x: sb.x + off.x, y: sb.y + off.y };
    if (distSqToSegment(p, sa, sb) <= thresh) return true;
    return distSqToSegment(p, a2, b2) <= thresh;
  }
  if (kind === "fibChannel") {
    const verts = screenVerts && screenVerts.length >= 3 ? screenVerts : null;
    if (!verts) return distSqToSegment(p, a, b) <= thresh;
    const [sa, sb, sc] = verts;
    const off = parallelChannelOffset(sa, sb, sc);
    for (const lv of FIB_LEVELS) {
      const la = fibChannelRailPoint(sa, sb, off, lv, "a");
      const lb = fibChannelRailPoint(sa, sb, off, lv, "b");
      if (distSqToSegment(p, la, lb) <= thresh) return true;
    }
    return false;
  }
  if (kind === "pitchfork") {
    const verts = screenVerts && screenVerts.length >= 3 ? screenVerts : null;
    if (!verts) return distSqToSegment(p, a, b) <= thresh;
    const [p0, p1, p2] = verts;
    const pfVar = parsePitchforkVariant(text);
    const tines = pitchforkTineSegments(p0, p1, p2, pfVar);
    return (
      distSqToSegment(p, tines.median[0], tines.median[1]) <= thresh ||
      distSqToSegment(p, tines.upper[0], tines.upper[1]) <= thresh ||
      distSqToSegment(p, tines.lower[0], tines.lower[1]) <= thresh
    );
  }
  if (kind === "fibCircles" || kind === "fibSpeedArcs") {
    const rMax = fibCirclesMaxRadius(a, b);
    if (rMax < 1e-3) return distSqToSegment(p, a, b) <= thresh;
    const dist = Math.hypot(p.x - a.x, p.y - a.y);
    for (const lv of FIB_LEVELS) {
      if (lv < 1e-6) continue;
      const ring = lv * rMax;
      if (Math.abs(dist - ring) <= HIT_PX) return true;
    }
    if (kind === "fibSpeedArcs") {
      const ang0 = Math.atan2(b.y - a.y, b.x - a.x);
      const ang1 = ang0 + Math.PI / 2;
      const ang = Math.atan2(p.y - a.y, p.x - a.x);
      const lo = Math.min(ang0, ang1);
      const hi = Math.max(ang0, ang1);
      if (ang >= lo - 0.12 && ang <= hi + 0.12 && dist <= rMax + HIT_PX) return true;
    }
    return distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "fibSpeed") {
    for (const [f0, f1] of fibSpeedFanSegments(a, b)) {
      if (distSqToSegment(p, f0, f1) <= thresh) return true;
    }
    return distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "fibTimezone") {
    const ftVar = parseFibTimeVariant(text);
    for (const lx of fibTimeScreenLineXs(a, b, ftVar)) {
      if (Math.abs(p.x - lx) <= HIT_PX) return true;
    }
    return distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "trendAngle" || kind === "info") {
    return distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "gannFan") {
    for (const [f0, f1] of gannFanSegments(a, b)) {
      if (distSqToSegment(p, f0, f1) <= thresh) return true;
    }
    return distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "gannBox" || kind === "gannSquare") {
    const x0 = Math.min(a.x, b.x) - HIT_PX;
    const x1 = Math.max(a.x, b.x) + HIT_PX;
    const y0 = Math.min(a.y, b.y) - HIT_PX;
    const y1 = Math.max(a.y, b.y) + HIT_PX;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return true;
    for (const [p0, p1] of gannBoxGridLines(a, b, 4, kind === "gannSquare")) {
      if (distSqToSegment(p, p0, p1) <= thresh) return true;
    }
    return false;
  }
  if (kind === "pitchfan") {
    const verts = screenVerts && screenVerts.length >= 3 ? screenVerts : null;
    if (!verts) return distSqToSegment(p, a, b) <= thresh;
    const [p0, p1, p2] = verts;
    const fans = pitchfanFanSegments(p0, p1, p2);
    for (const [f0, f1] of fans) {
      if (distSqToSegment(p, f0, f1) <= thresh) return true;
    }
    return distSqToSegment(p, p0, p1) <= thresh;
  }
  if (kind === "fibWedge") {
    for (const [f0, f1] of fibWedgeSegments(a, b)) {
      if (distSqToSegment(p, f0, f1) <= thresh) return true;
    }
    return false;
  }
  if (kind === "fibSpiral") {
    const spiral = fibSpiralScreenPoints(a, b, 48);
    for (let i = 0; i < spiral.length - 1; i++) {
      if (distSqToSegment(p, spiral[i], spiral[i + 1]) <= thresh) return true;
    }
    return false;
  }
  if (kind === "sineLine") {
    const wave = sineLineScreenPoints(a, b, 32);
    for (let i = 0; i < wave.length - 1; i++) {
      if (distSqToSegment(p, wave[i], wave[i + 1]) <= thresh) return true;
    }
    return false;
  }
  if (kind === "sector") {
    const r = Math.hypot(b.x - a.x, b.y - a.y);
    const dist = Math.hypot(p.x - a.x, p.y - a.y);
    if (dist > r + HIT_PX) return false;
    const ang = Math.atan2(p.y - a.y, p.x - a.x);
    const ang2 = Math.atan2(b.y - a.y, b.x - a.x);
    const lo = Math.min(0, ang2);
    const hi = Math.max(0, ang2);
    return ang >= lo - 0.08 && ang <= hi + 0.08;
  }
  if (kind === "highlight") {
    const verts = screenVerts && screenVerts.length >= 2 ? screenVerts : [a, b];
    for (let i = 0; i < verts.length - 1; i++) {
      if (distSqToSegment(p, verts[i], verts[i + 1]) <= thresh * 2.5) return true;
    }
    return false;
  }

  return distSqToSegment(p, a, b) <= thresh;
}

function pointInTri(p: ScreenPoint, t: ScreenPoint, u: ScreenPoint, v: ScreenPoint): boolean {
  const sign = (p1: ScreenPoint, p2: ScreenPoint, p3: ScreenPoint) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const d1 = sign(p, t, u);
  const d2 = sign(p, u, v);
  const d3 = sign(p, v, t);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

export function drawingLabel(kind: DrawingKind, text?: string): string {
  const pattern = parsePatternDrawingText(text);
  if (pattern) return pattern.name;
  const chVar = parseChannelVariant(text);
  if (chVar) return channelVariantLabel(chVar);
  const pfVar = text?.startsWith("lena-pitchfork:") ? parsePitchforkVariant(text) : null;
  if (pfVar && kind === "pitchfork") return pitchforkVariantLabel(pfVar);
  if (kind === "fibTimezone") return fibTimeVariantLabel(parseFibTimeVariant(text));
  switch (kind) {
    case "ray":
      return "Ray";
    case "extended":
      return "Extended Line";
    case "horz":
      return "Horizontal Line";
    case "horzRay":
      return "Horizontal Ray";
    case "vert":
      return "Vertical Line";
    case "crossLine":
      return "Cross Line";
    case "parallel":
      return "Parallel Channel";
    case "fib":
      return "Fib Retracement";
    case "fibExt":
      return "Fib Extension";
    case "fibChannel":
      return "Fib Channel";
    case "fibCircles":
      return "Fib Circles";
    case "fibSpiral":
      return "Fib Spiral";
    case "fibWedge":
      return "Fib Wedge";
    case "fibSpeedArcs":
      return "Fib Speed Resistance Arcs";
    case "fibSpeed":
      return "Fib Speed Resistance Fan";
    case "trendAngle":
      return "Trend Angle";
    case "info":
      return "Info Line";
    case "sineLine":
      return "Sine Line";
    case "sector":
      return "Sector";
    case "vpFixed":
      return "Fixed Range VP";
    case "vpAnchored":
      return "Anchored VP";
    case "highlight":
      return text?.startsWith("@lena:brush") ? "Brush" : "Highlighter";
    case "long": {
      if (text === "Forecast" || text?.startsWith("Forecast@")) return "Forecast";
      return "Long Position";
    }
    case "short":
      return "Short Position";
    case "pitchfork":
      return "Andrews Pitchfork";
    case "pitchfan":
      return "Pitchfan";
    case "gannFan":
      return "Gann Fan";
    case "gannBox":
      return "Gann Box";
    case "gannSquare":
      return "Gann Square";
    case "rect":
      return "Rectangle";
    case "rotatedRect":
      return "Rotated Rectangle";
    case "curve":
      return "Curve";
    case "arc":
      return "Arc";
    case "doubleCurve":
      return "Double Curve";
    case "ellipse":
      return "Ellipse";
    case "triangle":
      return "Triangle";
    case "trend":
      return "Trend Line";
    case "polyline":
      return "Polyline";
    case "path":
      return "Path";
    case "text":
      return annotationObjectTreeLabel(text);
    case "callout":
      return "Callout";
    case "arrow":
      return "Arrow";
    case "measure":
      return "Date / Price Range";
    default:
      return kind;
  }
}