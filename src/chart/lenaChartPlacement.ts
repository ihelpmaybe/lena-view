import type { IChartApi, MouseEventParams, Time } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import type { MainSeries } from "./rebuildSeries";
import { computeOhlcChangePct } from "./rebuildSeriesSanitize";
import { pointFromClick } from "./coords";
import {
  arrowMarkerVariant,
  defaultAnnotationText,
  isArrowOneClickTool,
  offsetDrawing,
  pickDrawingAt,
} from "../lib/drawings";
import { encodeAnnotationText } from "../lib/annotationTools";
import { fmtPrice } from "../lib/format";
import {
  commitVertexDrawing,
  projectDrawingToScreen,
  type PlacementUiCallbacks,
} from "./lenaChartDrawingHandlers";
import type { DragDrawingState, PendingDrawing } from "./lenaChartTypes";
import { newDrawingId, type ChartPoint, type Drawing, type LenaChartProps, type ScreenPoint } from "./types";
import { cleanPolylinePoints, polylineClickAction, polylineHint } from "../lib/polylineFinish";

/** Apply live drag offset to a drawing during crosshair move. */
export function applyDrawingDragMove(
  drag: DragDrawingState,
  series: MainSeries,
  param: MouseEventParams<Time>,
  p: LenaChartProps,
): void {
  if (!param.point || param.time == null || p.lockDrawings) return;
  const current = p.drawings.find((x) => x.id === drag.id);
  if (current?.locked || current?.kind === "tweet" || drag.origin.kind === "tweet") return;
  const curPt = pointFromClick(series, param.point, param.time);
  if (!curPt || !p.onReplaceDrawings) return;
  const dTime = (curPt.time as number) - (drag.anchorChart.time as number);
  const dPrice = curPt.price - drag.anchorChart.price;
  const moved = offsetDrawing(drag.origin, dTime, dPrice);
  p.onReplaceDrawings(p.drawings.map((d) => (d.id === drag.id ? moved : d)));
}

/** Emit safe, finite OHLC readout from crosshair hover params. */
export function emitCrosshairOhlc(
  series: MainSeries,
  param: MouseEventParams<Time>,
  bars: readonly Bar[],
  displayBars: readonly Bar[],
  onOhlc: LenaChartProps["onOhlc"],
): void {
  if (!param.seriesData.size || !onOhlc) return;
  const d = param.seriesData.get(series) as
    | { open?: number; high?: number; low?: number; close?: number; value?: number }
    | undefined;
  if (!d) return;
  const c = d.close ?? d.value ?? 0;
  const o = d.open ?? c;
  const h = d.high ?? c;
  const l = d.low ?? c;
  if (!Number.isFinite(c)) return;

  const idx =
    param.logical != null
      ? bars.length > 0
        ? Math.min(bars.length - 1, Math.max(0, Math.round(param.logical)))
        : -1
      : displayBars.findIndex((b) => b.time === param.time);
  const validIdx = idx >= 0 && idx < bars.length ? idx : -1;
  const prevClose = validIdx > 0 ? bars[validIdx - 1].close : bars[0]?.close ?? c;

  onOhlc({
    o: Number.isFinite(o) ? o : c,
    h: Number.isFinite(h) ? h : c,
    l: Number.isFinite(l) ? l : c,
    c,
    v: validIdx >= 0 && Number.isFinite(bars[validIdx].volume) ? bars[validIdx].volume : 0,
    chg: computeOhlcChangePct(c, prevClose),
  });
}

/** Handle click-to-zoom tool on the chart time scale. */
export function handleZoomToolClick(
  chart: IChartApi,
  param: MouseEventParams<Time>,
  p: LenaChartProps,
): void {
  const ts = chart.timeScale();
  const vr = ts.getVisibleLogicalRange();
  if (vr) {
    const mid = param.logical ?? (vr.from + vr.to) / 2;
    const ev = param.sourceEvent;
    const out = Boolean(ev?.shiftKey || ev?.altKey);
    const factor = out ? 1.55 : 0.65;
    const span = Math.max(8, (vr.to - vr.from) * factor);
    ts.setVisibleLogicalRange({ from: mid - span / 2, to: mid + span / 2 });
  }
  if (!p.stayInDrawing) p.onToolChange?.("cursor");
}

/** Step polyline / path placement state machine. */
export function stepPolylinePlacement(
  p: LenaChartProps,
  kind: Drawing["kind"],
  pend: PendingDrawing | null,
  pt: ChartPoint,
  ui: PlacementUiCallbacks,
  project?: (point: ChartPoint) => ScreenPoint | null,
): void {
  const name = kind === "path" ? "path" : "polyline";
  if (!pend || pend.kind !== kind) {
    ui.setPending({ kind, points: [pt] });
    ui.setHint(polylineHint(name, 1));
    return;
  }
  const points = cleanPolylinePoints(pend.points);
  const action = polylineClickAction(name, points, pt, project);
  if (action === "ignore") {
    ui.setHint(polylineHint(name, points.length));
    return;
  }
  if (action === "finish") {
    commitVertexDrawing(p, kind, points, ui);
    return;
  }
  if (action === "close") {
    commitVertexDrawing(p, kind, [...points, { ...points[0]! }], ui);
    return;
  }
  const nextPts = [...points, pt];
  ui.setPending({ kind, points: nextPts });
  ui.setHint(polylineHint(name, nextPts.length));
}

/** Step three-click drawing placement state machine (parallel, fibChannel, pitchfork, fibExt, etc.). */
export function stepThreeClickPlacement(
  p: LenaChartProps,
  kind: Drawing["kind"],
  pend: PendingDrawing | null,
  pt: ChartPoint,
  ui: PlacementUiCallbacks,
): void {
  if (!pend || pend.kind !== kind) {
    ui.setPending({ kind, points: [pt] });
    ui.setHint(
      kind === "projection"
        ? "Projection: click reference move end (2/3)"
        : kind === "parallel" || kind === "fibChannel"
        ? "Click channel end (2nd point)"
        : kind === "pitchfork" || kind === "pitchfan"
          ? "Click baseline end (2nd point)"
          : "Click trend end (2nd point)",
    );
    return;
  }
  if (pend.points.length === 1) {
    ui.setPending({ kind, points: [pend.points[0], pt] });
    ui.setHint(
      kind === "projection"
        ? "Projection: click where the projected move starts (3/3)"
        : kind === "parallel" || kind === "fibChannel"
          ? "Click channel width (3rd point)"
        : kind === "pitchfork"
          ? "Click median anchor (3rd point)"
          : kind === "pitchfan"
            ? "Click fan apex (3rd point)"
            : "Click retracement end (3rd point)",
    );
    return;
  }
  if (pend.points.length === 2) {
    commitVertexDrawing(p, kind, [pend.points[0], pend.points[1], pt], ui);
  }
}

/** Step standard two-click drawing placement state machine. */
export function stepTwoClickPlacement(
  p: LenaChartProps,
  kind: Drawing["kind"],
  pend: PendingDrawing | null,
  pt: ChartPoint,
  ui: PlacementUiCallbacks,
): void {
  if (!pend || pend.kind !== kind) {
    ui.setPending({ kind, points: [pt] });
    ui.setHint(
      kind === "callout"
        ? "Click callout label position (2nd point)"
        : kind === "arrow"
          ? "Click arrow head (2nd point)"
          : kind === "fibCircles" || kind === "circle"
            ? "Click on circumference (2nd point)"
            : kind === "fibSpeedArcs"
              ? "Click arc radius end (2nd point)"
              : "Click second point",
    );
    return;
  }
  commitVertexDrawing(p, pend.kind, [pend.points[0], pt], ui);
}

/** Pick or remove a drawing at click coordinates. */
export function handlePickOrRemoveClick(
  chart: IChartApi,
  series: MainSeries | null,
  displayBars: Bar[],
  p: LenaChartProps,
  point: { x: number; y: number },
): void {
  const hit = pickDrawingAt(
    p.hideDrawings ? [] : p.drawings.filter((d) => !d.hidden),
    point.x,
    point.y,
    (d) => projectDrawingToScreen(chart, series, displayBars, d),
  );
  if (p.tool === "remove") {
    if (hit) p.onRemoveDrawing?.(hit);
  } else {
    p.onSelectDrawing?.(hit);
  }
}

/** Commit a one-click drawing (text, note, arrow marker, horz/vert/crossLine). */
export function commitOneClickDrawing(
  p: LenaChartProps,
  placeKind: Drawing["kind"],
  a: ChartPoint,
  b: ChartPoint,
  ui: PlacementUiCallbacks,
): void {
  const tool = p.tool;
  const arrowOne = isArrowOneClickTool(tool);
  p.onAddDrawing?.({
    id: newDrawingId(),
    kind: arrowOne ? "arrow" : placeKind,
    a,
    b,
    color: placeKind === "text" ? (tool === "note" ? "#f0b90b" : "#d1d4dc") : "#7c4dff",
    text: arrowOne
      ? arrowMarkerVariant(tool)
      : placeKind === "text"
        ? encodeAnnotationText(
            tool,
            tool === "priceNote" ? fmtPrice(a.price) : defaultAnnotationText(tool),
          )
        : undefined,
  });
  ui.setPending(null);
  ui.setDraftScreen(null);
  ui.setHint("");
  if (!p.stayInDrawing) p.onToolChange?.("cursor");
}
