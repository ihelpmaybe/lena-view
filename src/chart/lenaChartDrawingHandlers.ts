import type { IChartApi, Time } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import type { MainSeries } from "./rebuildSeries";
import { chartPointForPlacement, chartToScreen, screenToChart } from "./coords";
import { forecastToolMeta } from "../lib/forecastTools";
import { DEFAULT_POSITION_R, encodePositionMeta } from "../lib/positionTools";
import { defaultFreehandStrokeForTool, encodeFreehandStroke } from "../lib/freehandStroke";
import {
  cloneDrawing,
  defaultAnnotationText,
  drawingVertices,
  FREEHAND_SAMPLE_PX,
  isFreehandDrawTool,
  isPolylineDrawKind,
  isThreeClickDrawKind,
} from "../lib/drawings";
import {
  encodePatternDrawingText,
  isPatternDrawTool,
  patternSpecForTool,
} from "../lib/patternTools";
import { encodeChannelVariant, regressionLineChartPoints } from "../lib/channelTools";
import { readVolHeightRatio, saveVolPaneHeightRatio } from "./volumePane";
import type {
  DraftScreenState,
  LenaChartRefs,
  PendingDrawing,
} from "./lenaChartTypes";

const TOOL_VARIANTS: Record<string, string> = {
  disjoint: "lena-channel:disjoint",
  flatTop: "lena-channel:flatTop",
  regres: "lena-channel:regres",
  schiff: "lena-pitchfork:schiff",
  modifiedSchiff: "lena-pitchfork:modifiedSchiff",
  insidePitchfork: "lena-pitchfork:inside",
  pitchfork: "lena-pitchfork:andrews",
  fibTrendTime: "lena-fibtime:trendBased",
};

export function colorForDrawingKind(
  kind: Drawing["kind"],
  placementColor?: string | null,
): string {
  if (placementColor) return placementColor;
  if (kind === "measure" || kind === "highlight" || kind === "pitchfan") return "#f0b90b";
  if (kind === "long") return "#089981";
  if (kind === "short") return "#f23645";
  if (
    kind === "fib" || kind === "fibExt" || kind === "fibChannel" ||
    kind === "fibCircles" || kind === "fibSpeedArcs" || kind === "fibSpiral" || kind === "fibWedge"
  ) {
    return "#9e9e9e";
  }
  return "#7c4dff";
}

export function variantTextForTool(toolId: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(TOOL_VARIANTS, toolId)
    ? TOOL_VARIANTS[toolId]
    : undefined;
}
import {
  newDrawingId,
  type ChartPoint,
  type Drawing,
  type LenaChartProps,
  type ScreenPoint,
} from "./types";

export function projectDrawingToScreen(
  chart: IChartApi,
  series: MainSeries | null,
  displayBars: Bar[],
  d: Drawing,
): { a: ScreenPoint; b: ScreenPoint; verts?: ScreenPoint[] } | null {
  if (!series) return null;
  const verts = drawingVertices(d)
    .map((cp) => chartToScreen(chart, series, cp, displayBars))
    .filter((p): p is ScreenPoint => p != null);
  const a = verts[0] ?? chartToScreen(chart, series, d.a, displayBars);
  const b = verts[verts.length - 1] ?? chartToScreen(chart, series, d.b, displayBars);
  if (!a || !b) return null;
  return { a, b, verts: verts.length >= 2 ? verts : undefined };
}

export function chartPointFromPointerEvent(
  chart: IChartApi | null,
  series: MainSeries | null,
  props: LenaChartProps,
  displayBars: Bar[],
  e: PointerEvent,
): ChartPoint | null {
  if (!series || !chart) return null;
  const rect = chart.chartElement().getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const time = chart.timeScale().coordinateToTime(x);
  if (time == null) return null;
  const replay = props.replay;
  return chartPointForPlacement(chart, series, { x, y }, time, props.magnet, displayBars, {
    clampToBars: Boolean(replay?.enabled && replay.hideFuture),
  });
}

export function buildDraftScreenPreview(
  chart: IChartApi,
  series: MainSeries,
  props: LenaChartProps,
  displayBars: Bar[],
  pend: PendingDrawing,
  point: ScreenPoint,
  time: Time,
): DraftScreenState | null {
  const replayClamp = Boolean(props.replay?.enabled && props.replay.hideFuture);
  const b = chartPointForPlacement(chart, series, point, time, props.magnet, displayBars, {
    clampToBars: replayClamp,
  });
  const anchors = pend.points;
  const screens = anchors
    .map((cp) => chartToScreen(chart, series, cp, displayBars))
    .filter((s): s is ScreenPoint => s != null);
  const bScreen = b ? chartToScreen(chart, series, b, displayBars) : null;
  if (!screens.length || !bScreen) return null;

  const triPreview =
    isThreeClickDrawKind(pend.kind) && anchors.length >= 2
      ? [...screens, bScreen]
      : undefined;

  return {
    a: screens[0],
    b: bScreen,
    kind: pend.kind,
    color: colorForDrawingKind(pend.kind, props.placementColor),
    text: isPatternDrawTool(props.tool)
      ? encodePatternDrawingText(props.tool)
      : pend.kind === "callout"
        ? defaultAnnotationText("callout")
        : undefined,
    chartA: anchors[0],
    chartB: b ?? undefined,
    vertices: isPolylineDrawKind(pend.kind) ? [...screens, bScreen] : triPreview,
  };
}

export type PlacementUiCallbacks = {
  setPending: (next: PendingDrawing | null) => void;
  setDraftScreen: (next: DraftScreenState | null) => void;
  setHint: (next: string) => void;
};

export function commitVertexDrawing(
  props: LenaChartProps,
  kind: Drawing["kind"],
  points: ChartPoint[],
  ui: PlacementUiCallbacks,
  extra?: { text?: string },
): void {
  const patternNeed = isPatternDrawTool(props.tool)
    ? patternSpecForTool(props.tool)?.count
    : undefined;
  const need =
    props.tool === "disjoint" ? 4 : patternNeed ?? (isThreeClickDrawKind(kind) ? 3 : 2);
  if (points.length < need) return;

  const ft = forecastToolMeta(props.tool);
  const drawKind = ft?.kind ?? kind;
  const storeVerts =
    isPolylineDrawKind(drawKind) ||
    isThreeClickDrawKind(drawKind) ||
    props.tool === "disjoint";
  const positionText =
    drawKind === "long" || drawKind === "short"
      ? encodePositionMeta({
          r: DEFAULT_POSITION_R,
          tag: ft?.tag === "Forecast" ? "Forecast" : undefined,
        })
      : undefined;

  const drawing: Drawing = {
    id: newDrawingId(),
    kind: drawKind,
    a: points[0],
    b: drawKind === "fibExt" ? points[2] : points[points.length - 1],
    color: ft?.color ?? colorForDrawingKind(drawKind, props.placementColor),
    text:
      extra?.text ??
      positionText ??
      ft?.tag ??
      variantTextForTool(props.tool) ??
      (drawKind === "callout" ? defaultAnnotationText("callout") : undefined),
    points: storeVerts ? points : undefined,
  };
  props.onAddDrawing?.(drawing);
  ui.setPending(null);
  ui.setDraftScreen(null);
  ui.setHint("");
  if (!props.stayInDrawing) props.onToolChange?.("cursor");
}

/** Handle multi-click pattern, disjoint channel, and regression tools. Returns true if consumed. */
export function handleSpecialMultiClickTool(
  props: LenaChartProps,
  displayBars: Bar[],
  pend: PendingDrawing | null,
  pt: ChartPoint,
  ui: PlacementUiCallbacks,
): boolean {
  const tool = props.tool;
  const patternSpec = patternSpecForTool(tool);
  if (patternSpec) {
    if (!pend || pend.kind !== "polyline") {
      ui.setPending({ kind: "polyline", points: [pt] });
      ui.setHint(`${patternSpec.name}: click point ${patternSpec.labels[0]} (1/${patternSpec.count})`);
      return true;
    }
    const nextPts = [...pend.points, pt];
    if (nextPts.length >= patternSpec.count) {
      commitVertexDrawing(props, "polyline", nextPts.slice(0, patternSpec.count), ui, {
        text: isPatternDrawTool(tool) ? encodePatternDrawingText(tool) : undefined,
      });
      return true;
    }
    ui.setPending({ kind: "polyline", points: nextPts });
    const nextLab = patternSpec.labels[nextPts.length] ?? `${nextPts.length + 1}`;
    ui.setHint(`${patternSpec.name}: click point ${nextLab} (${nextPts.length + 1}/${patternSpec.count})`);
    return true;
  }

  if (tool === "disjoint") {
    const chKind = "parallel" as const;
    if (!pend || pend.kind !== chKind) {
      ui.setPending({ kind: chKind, points: [pt] });
      ui.setHint("Disjoint channel: rail 1 end (2/4)");
      return true;
    }
    const nextPts = [...pend.points, pt];
    if (nextPts.length < 4) {
      ui.setPending({ kind: chKind, points: nextPts });
      const msg =
        nextPts.length === 2
          ? "Disjoint: rail 2 start (3/4)"
          : "Disjoint: rail 2 end (4/4)";
      ui.setHint(msg);
      return true;
    }
    commitVertexDrawing(props, chKind, nextPts.slice(0, 4), ui);
    return true;
  }

  if (tool === "regres") {
    const regKind = "parallel" as const;
    if (!pend || pend.kind !== regKind) {
      ui.setPending({ kind: regKind, points: [pt] });
      ui.setHint("Regression: click range end (2nd point)");
      return true;
    }
    const fitted = regressionLineChartPoints(
      displayBars as { time: ChartPoint["time"]; close: number }[],
      pend.points[0].time,
      pt.time,
    );
    const endpoints: ChartPoint[] = fitted
      ? [fitted.a, fitted.b]
      : [pend.points[0], { time: pt.time, price: pt.price }];
    commitVertexDrawing(props, regKind, endpoints, ui, {
      text: encodeChannelVariant("regres"),
    });
    return true;
  }

  return false;
}

export function createPointerStrokeHandlers(
  chartEl: HTMLElement,
  refs: LenaChartRefs,
  setDraftScreen: (next: DraftScreenState | null) => void,
  bumpAfterPaint: () => void,
  pressAtRef: { current: { x: number; y: number } | null },
) {
  let lastFreehandScreen: ScreenPoint | null = null;

  const releaseCaptureSafe = (pointerId: number) => {
    try {
      chartEl.releasePointerCapture(pointerId);
    } catch {
      /* ignore */
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    pressAtRef.current = { x: e.clientX, y: e.clientY };
    const p = refs.propsRef.current;
    if (isFreehandDrawTool(p.tool) && !p.lockDrawings) {
      const pt = chartPointFromPointerEvent(
        refs.chartRef.current,
        refs.mainRef.current,
        p,
        refs.displayBarsRef.current,
        e,
      );
      if (pt) {
        refs.freehandRef.current = { points: [pt], pointerId: e.pointerId };
        lastFreehandScreen = { x: e.clientX, y: e.clientY };
        try {
          chartEl.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
    }
  };

  const onPointerMoveStroke = (e: PointerEvent) => {
    const fh = refs.freehandRef.current;
    if (!fh || e.pointerId !== fh.pointerId) return;
    const series = refs.mainRef.current;
    const c = refs.chartRef.current;
    if (!series || !c) return;
    if (lastFreehandScreen) {
      const dist = Math.hypot(
        e.clientX - lastFreehandScreen.x,
        e.clientY - lastFreehandScreen.y,
      );
      if (dist < FREEHAND_SAMPLE_PX) return;
    }
    const p = refs.propsRef.current;
    const pt = chartPointFromPointerEvent(c, series, p, refs.displayBarsRef.current, e);
    if (!pt) return;
    fh.points.push(pt);
    lastFreehandScreen = { x: e.clientX, y: e.clientY };
    const screens = fh.points
      .map((cp) => chartToScreen(c, series, cp, refs.displayBarsRef.current))
      .filter((s): s is ScreenPoint => s != null);
    if (screens.length >= 2) {
      const stroke = defaultFreehandStrokeForTool(p.tool);
      setDraftScreen({
        a: screens[0],
        b: screens[screens.length - 1],
        kind: "highlight",
        color: stroke.kind === "brush" ? "#7c4dff" : "#f0b90b",
        text: encodeFreehandStroke(stroke),
        vertices: screens,
        chartA: fh.points[0],
        chartB: fh.points[fh.points.length - 1],
      });
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const fh = refs.freehandRef.current;
    if (fh && e.pointerId === fh.pointerId) {
      refs.freehandRef.current = null;
      releaseCaptureSafe(e.pointerId);
      const p = refs.propsRef.current;
      lastFreehandScreen = null;
      if (fh.points.length >= 2 && p.onAddDrawing) {
        const pts = fh.points;
        const stroke = defaultFreehandStrokeForTool(p.tool);
        p.onAddDrawing({
          id: newDrawingId(),
          kind: "highlight",
          a: pts[0],
          b: pts[pts.length - 1],
          color: stroke.kind === "brush" ? "#7c4dff" : "#f0b90b",
          points: pts,
          text: encodeFreehandStroke(stroke),
        });
        if (!p.stayInDrawing) p.onToolChange?.("cursor");
      }
      setDraftScreen(null);
      pressAtRef.current = null;
    }

    const drag = refs.dragRef.current;
    if (drag) {
      refs.dragRef.current = null;
      const p = refs.propsRef.current;
      const cur = p.drawings;
      if (
        p.onReplaceDrawings &&
        drag.undoBase !== cur &&
        JSON.stringify(drag.undoBase) !== JSON.stringify(cur)
      ) {
        p.onReplaceDrawings(cur, { undoBase: drag.undoBase });
      }
    }

    bumpAfterPaint();
    const c = refs.chartRef.current;
    if (c && refs.volRef.current) {
      const ratio = readVolHeightRatio(c);
      if (ratio != null) saveVolPaneHeightRatio(refs.propsRef.current.symbol, ratio);
    }
  };

  const onPointerCancel = (e: PointerEvent) => {
    const fh = refs.freehandRef.current;
    if (fh && e.pointerId === fh.pointerId) {
      refs.freehandRef.current = null;
      releaseCaptureSafe(e.pointerId);
      lastFreehandScreen = null;
      setDraftScreen(null);
    }
    if (refs.dragRef.current) {
      const drag = refs.dragRef.current;
      refs.dragRef.current = null;
      refs.propsRef.current.onReplaceDrawings?.(drag.undoBase);
    }
    pressAtRef.current = null;
  };

  return { onPointerDown, onPointerMoveStroke, onPointerUp, onPointerCancel };
}

export function beginMoveDrawingOnChart(
  refs: LenaChartRefs,
  id: string,
  client: { x: number; y: number },
): void {
  const chart = refs.chartRef.current;
  const series = refs.mainRef.current;
  const p = refs.propsRef.current;
  if (!chart || !series || p.lockDrawings || !p.onReplaceDrawings) return;
  const d = p.drawings.find((x) => x.id === id);
  if (!d || d.locked || d.hidden) return;
  const rect = chart.chartElement().getBoundingClientRect();
  const anchorChart = screenToChart(chart, series, {
    x: client.x - rect.left,
    y: client.y - rect.top,
  });
  if (!anchorChart) return;
  refs.dragRef.current = {
    id,
    origin: cloneDrawing(d),
    anchorChart,
    undoBase: p.drawings,
  };
  p.onSelectDrawing?.(id);
}
