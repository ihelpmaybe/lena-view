import type { IChartApi, MouseEventParams, Time } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import type { DrawToolId } from "../data/tools";
import type { ContextMenuItem } from "./ContextMenu";
import { chartPointForPlacement, chartToScreen } from "./coords";
import {
  captureBarsPattern,
  futureChartPoint,
  revealFutureDrawing,
  logicalToChartTime,
} from "../lib/ghostCandles";
import {
  clickWasDrag,
  horzSecondAnchor,
  isArrowOneClickTool,
  isFreehandDrawTool,
  isOneClickDrawKind,
  isPickDrawTool,
  isTextAnnotationTool,
} from "../lib/drawings";
import {
  buildDraftScreenPreview,
  handleSpecialMultiClickTool,
  type PlacementUiCallbacks,
} from "./lenaChartDrawingHandlers";
import {
  applyDrawingDragMove,
  commitOneClickDrawing,
  handlePickOrRemoveClick,
  handleZoomToolClick,
  stepPolylinePlacement,
  stepThreeClickPlacement,
  stepTwoClickPlacement,
} from "./lenaChartPlacement";
import {
  PASS_TOOLS,
  type DraftScreenState,
  type LenaChartRefs,
  type PendingDrawing,
} from "./lenaChartTypes";
import type { MainSeries } from "./rebuildSeries";
import { toolToKind } from "./toolToKind";
import { vwapAnchorIndex } from "../lib/anchoredVwapDrawing";
import { projectionChartPoints } from "../lib/forecastGeometry";
import { fixedGannInitialCorner } from "../lib/dedicatedShapes";
import type { ChartPoint, Drawing, LenaChartProps, ScreenPoint } from "./types";

/**
 * Lazy-loaded chart drawing interaction engine (placement, drag, hit-test, hints, context menu, and stroke handlers).
 * Kept out of the base `lena-view/chart` entry chunk until a drawing tool, drawing, or context menu is used.
 */
export {
  beginMoveDrawingOnChart,
  buildDraftScreenPreview,
  commitVertexDrawing,
  finishBarsPatternAfterLatest,
  createPointerStrokeHandlers,
  handleSpecialMultiClickTool,
  projectDrawingToScreen,
  type PlacementUiCallbacks,
} from "./lenaChartDrawingHandlers";
export {
  applyDrawingDragMove,
  commitOneClickDrawing,
  handlePickOrRemoveClick,
  handleZoomToolClick,
  stepPolylinePlacement,
  stepThreeClickPlacement,
  stepTwoClickPlacement,
} from "./lenaChartPlacement";
export {
  clickWasDrag,
  horzSecondAnchor,
  isArrowOneClickTool,
  isFreehandDrawTool,
  isOneClickDrawKind,
  isPickDrawTool,
  isPolylineDrawKind,
  isTextAnnotationTool,
  isThreeClickDrawKind,
  vertSecondAnchor,
} from "../lib/drawings";
export { chartPointForPlacement, chartToScreen, toolToKind };
export { decimateDrawingsForViewport } from "./overlayDecimate";

const PATTERN_HINTS: Record<string, string> = {
  abcdPattern: "ABCD Pattern: click point A (1/4)",
  xabcdPattern: "XABCD Pattern: click point X (1/5)",
  cypherPattern: "Cypher Pattern: click point X (1/5)",
  threeDrives: "Three Drives: click point 1 (1/7)",
  headShoulders: "Head and Shoulders: click point 1 (1/7)",
  elliottImpulse: "Elliott Impulse (12345): click point 1 (1/5)",
  elliottCorrection: "Elliott Correction (ABC): click point A (1/3)",
  elliottTriangle: "Elliott Triangle (ABCDE): click point A (1/5)",
  elliottDoubleCombo: "Elliott Double Combo (WXY): click point W (1/3)",
  elliottTripleCombo: "Elliott Triple Combo (WXYXZ): click point W (1/5)",
  timeCycles: "Time Cycles: click point 0 (1/2)",
  cyclicLines: "Cyclic Lines: click point 0 (1/2)",
};

const TEXT_ANNOTATION_TOOLS = new Set([
  "text", "note", "anchoredText", "priceNote", "signpost", "emoji", "sticker", "icon",
]);
const ARROW_ONE_CLICK_TOOLS = new Set([
  "arrowMarker", "arrowMarkUp", "arrowMarkDown", "arrowMarkLeft", "arrowMarkRight", "flag",
]);
const ONE_CLICK_LINE_TOOLS = new Set(["horz", "horzRay", "vert", "crossLine"]);
const FREEHAND_TOOLS = new Set(["highlighter", "brush"]);
const PICK_TOOLS = new Set(["cursor", "cross", "dot"]);
const CHANNEL_TOOLS = new Set(["parallel", "disjoint", "flatTop", "regres", "fibChannel"]);
const PITCHFORK_TOOLS = new Set([
  "pitchfork", "schiff", "modifiedSchiff", "insidePitchfork", "pitchfan",
]);

export { colorForDrawingKind, variantTextForTool } from "./lenaChartDrawingHandlers";

export function initialToolHint(
  tool: DrawToolId,
  drawingMode: boolean,
  isZoom: boolean,
): string {
  if (drawingMode) {
    if (TEXT_ANNOTATION_TOOLS.has(tool)) return "Click to place note · drag pans";
    if (ARROW_ONE_CLICK_TOOLS.has(tool)) return "Click chart to place arrow marker";
    if (ONE_CLICK_LINE_TOOLS.has(tool)) return "Click chart to place";
    if (tool === "callout") return "Click arrow tip (1st point)";
    if (tool === "fibExt") return "Click trend start (1st point)";
    if (CHANNEL_TOOLS.has(tool)) return "Click channel start (1st point)";
    if (PITCHFORK_TOOLS.has(tool)) return "Click baseline start (1st point)";
    if (tool === "fibSpeedArcs") return "Click arc center (1st point)";
    if (tool === "fibCircles" || tool === "circle") return "Click circle center (1st point)";
    if (tool === "trianglePattern") return "Triangle Pattern: click alternating swing point 1/4";
    if (tool === "gannSquareFixed") return "Gann Square Fixed: click origin (1st point)";
    if (tool === "barsPattern") return "Bars Pattern: click the first source bar (1/3)";
    if (tool === "forecast") return "Forecast: click source (1st point)";
    if (tool === "projection") return "Projection: click reference move start (1/3)";
    if (tool === "ghostFeed") return "Ghost Feed: click start of synthetic candles (1st point)";
    if (tool === "path") return "Path: click first point · double-click or Enter to finish";
    if (FREEHAND_TOOLS.has(tool)) return "Drag to highlight · release to finish";
    if (tool === "anchoredVp") return "Click anchor bar for volume profile";
    if (tool === "anchoredVwap") return "Click anchor bar for Anchored VWAP";
    if (tool === "fixedRangeVp") return "Click range start (1st point)";
    if (tool === "sineLine" || tool === "fibSpiral" || tool === "fibWedge" || tool === "sector") {
      return "Click first point";
    }
    if (Object.prototype.hasOwnProperty.call(PATTERN_HINTS, tool)) {
      return PATTERN_HINTS[tool]!;
    }
    if (tool === "polyline") return "Polyline: click first point · double-click or Enter to finish";
    if (tool.startsWith("arrow")) {
      return "Click tail (1st point) · second click sets arrow head";
    }
    return "Click first point";
  }
  if (isZoom) return "Click zoom in · Shift+click zoom out";
  if (PICK_TOOLS.has(tool)) return "Click drawing to select · drag to move · Delete removes";
  return "";
}

export function buildChartContextMenuItems(
  props: LenaChartProps,
  onResetView: () => void,
): ContextMenuItem[] {
  return [
    {
      type: "item",
      label: props.logScale ? "Linear scale" : "Logarithmic scale",
      shortcut: "L",
      action: () => {
        props.onLogScale?.(!props.logScale);
        if (!props.logScale) props.onPctScale?.(false);
      },
    },
    {
      type: "item",
      label: props.autoScale ? "Lock scale" : "Auto scale",
      action: () => props.onAutoScale?.(!props.autoScale),
    },
    {
      type: "item",
      label: props.pctScale ? "Regular scale" : "Percent scale",
      action: () => {
        props.onPctScale?.(!props.pctScale);
        if (!props.pctScale) props.onLogScale?.(false);
      },
    },
    { type: "sep" },
    { type: "item", label: "Trend line", shortcut: "T", action: () => props.onToolChange?.("trend") },
    { type: "item", label: "Horizontal line", shortcut: "H", action: () => props.onToolChange?.("horz") },
    { type: "item", label: "Fib retracement", shortcut: "F", action: () => props.onToolChange?.("fibRetrace") },
    { type: "sep" },
    { type: "item", label: "Reset view", action: onResetView },
    {
      type: "item",
      label: "Remove selected",
      danger: true,
      action: () => {
        if (props.selectedDrawingId) props.onRemoveDrawing?.(props.selectedDrawingId);
      },
    },
    {
      type: "item",
      label: "Clear all drawings",
      danger: true,
      action: () => props.onClearDrawings?.(),
    },
  ];
}

export function reprojectDraftScreen(
  chart: IChartApi,
  series: MainSeries,
  pend: PendingDrawing,
  prev: DraftScreenState | null,
  disp: Bar[],
): DraftScreenState | null {
  if (!prev?.chartB) return prev;
  const screens = pend.points
    .map((cp) => chartToScreen(chart, series, cp, disp))
    .filter((s): s is ScreenPoint => s != null);
  const bScreen = chartToScreen(chart, series, prev.chartB, disp);
  if (!screens.length || !bScreen) return prev;
  return {
    ...prev,
    a: screens[0],
    b: bScreen,
    vertices: prev.vertices ? [...screens, bScreen] : undefined,
    chartVertices: prev.chartVertices ? [...pend.points, prev.chartB] : undefined,
  };
}

function allowsFuturePlacement(tool: DrawToolId, pend: PendingDrawing | null): boolean {
  if (tool === "forecast" || tool === "projection" || tool === "ghostFeed") return true;
  if (tool === "barsPattern") {
    return pend?.kind === "barsPattern" && pend.points.length >= 2;
  }
  return false;
}

export function handleDrawingCrosshairMove(
  chart: IChartApi,
  series: MainSeries,
  param: MouseEventParams<Time>,
  refs: LenaChartRefs,
  scheduleDraft: (fn: () => void) => void,
  setDraftScreen: (next: DraftScreenState | null) => void,
): void {
  const props = refs.propsRef.current;
  if (refs.dragRef.current) {
    let moveParam = param;
    if (param.time == null && param.point) {
      const dragged = props.drawings.find((d) => d.id === refs.dragRef.current?.id);
      if (
        dragged &&
        (dragged.kind === "barsPattern" ||
          dragged.kind === "forecast" ||
          dragged.kind === "projection" ||
          dragged.kind === "ghostFeed")
      ) {
        const future = futureChartPoint(chart, series, param.point, refs.displayBarsRef.current);
        if (future) moveParam = { ...param, time: future.time };
      }
    }
    applyDrawingDragMove(refs.dragRef.current, series, moveParam, props);
  }
  const pend = refs.pendingRef.current;
  if (
    pend &&
    !isOneClickDrawKind(pend.kind) &&
    !isTextAnnotationTool(props.tool) &&
    param.point
  ) {
    const point = param.point;
    const future = allowsFuturePlacement(props.tool, pend)
      ? futureChartPoint(chart, series, point, refs.displayBarsRef.current)
      : null;
    const time = future?.time ?? param.time;
    if (time == null) return;
    scheduleDraft(() => {
      if (refs.mainRef.current !== series) return;
      if (
        (pend.kind === "path" || pend.kind === "polyline") &&
        refs.pendingRef.current !== pend
      ) return;
      const preview = buildDraftScreenPreview(
        chart,
        series,
        refs.propsRef.current,
        refs.displayBarsRef.current,
        pend,
        point,
        time,
        future ?? undefined,
      );
      if (preview) setDraftScreen(preview);
    });
  }
}

export function prepareChartClick(
  chart: IChartApi,
  series: MainSeries,
  refs: LenaChartRefs,
  tool: DrawToolId,
  param: MouseEventParams<Time>,
  pressAt: { x: number; y: number } | null,
  ui: PlacementUiCallbacks,
): { curP: LenaChartProps; disp: Bar[]; pt: ChartPoint; kind: Drawing["kind"] } | null {
  if (!param.point) return null;
  const curP = refs.propsRef.current;
  const disp = refs.displayBarsRef.current;
  if (tool === "zoom") { handleZoomToolClick(chart, param, curP); return null; }
  const ptPx = { x: param.point.x, y: param.point.y };
  const ev = param.sourceEvent as MouseEvent | undefined;
  const evPos = ev ? { clientX: ev.clientX, clientY: ev.clientY } : undefined;
  if ((tool === "remove" || isPickDrawTool(tool)) && !curP.lockDrawings) {
    if (!clickWasDrag(pressAt, evPos)) handlePickOrRemoveClick(chart, series, disp, curP, ptPx);
    return null;
  }
  if (PASS_TOOLS.has(tool) || curP.lockDrawings || isFreehandDrawTool(tool)) return null;
  if (clickWasDrag(pressAt, evPos)) {
    // Keep an unfinished multi-point path or polyline when the pointer slips.
    if ((tool === "path" || tool === "polyline") && refs.pendingRef.current) return null;
    ui.setPending(null);
    ui.setDraftScreen(null);
    return null;
  }
  const pending = refs.pendingRef.current;
  if (allowsFuturePlacement(tool, pending)) {
    const future = futureChartPoint(chart, series, ptPx, disp);
    if (future) return { curP, disp, pt: future, kind: toolToKind(tool) };
  }
  const clickTime = param.time ?? chart.timeScale().coordinateToTime(ptPx.x) ?? null;
  if (clickTime == null) return null;
  const pt = chartPointForPlacement(chart, series, ptPx, clickTime, curP.magnet, disp, {
    clampToBars: Boolean(curP.replay?.enabled && curP.replay.hideFuture),
  });
  return pt ? { curP, disp, pt, kind: toolToKind(tool) } : null;
}

export function finishChartClick(
  curP: LenaChartProps,
  disp: Bar[],
  pend: PendingDrawing | null,
  tool: DrawToolId,
  kind: Drawing["kind"],
  placeKind: Drawing["kind"],
  pt: ChartPoint,
  ui: PlacementUiCallbacks,
  flags: {
    oneClick: boolean;
    vertB?: ChartPoint;
    poly: boolean;
    threeClick: boolean;
    project?: (point: ChartPoint) => ScreenPoint | null;
  },
): void {
  if (tool === "anchoredVwap") {
    const index = vwapAnchorIndex(disp, Number(pt.time));
    if (index < 0) {
      ui.setHint("Click a displayed bar to anchor VWAP");
      return;
    }
    const bar = disp[index]!;
    const anchor = { time: bar.time, price: (bar.high + bar.low + bar.close) / 3 };
    commitOneClickDrawing(curP, "anchoredVwap", anchor, { ...anchor }, ui);
    return;
  }
  if (tool === "anchoredVp") { commitOneClickDrawing(curP, "vpAnchored", pt, pt, ui); return; }
  if (flags.oneClick || isArrowOneClickTool(tool)) {
    const b =
      placeKind === "horz" || placeKind === "horzRay"
        ? horzSecondAnchor(pt, disp)
        : flags.vertB ?? pt;
    commitOneClickDrawing(curP, placeKind, pt, b, ui);
    return;
  }
  if (handleSpecialMultiClickTool(curP, disp, pend, pt, ui)) return;
  if (flags.poly) return stepPolylinePlacement(curP, kind, pend, pt, ui, flags.project);
  if (flags.threeClick) return stepThreeClickPlacement(curP, kind, pend, pt, ui);
  stepTwoClickPlacement(curP, kind, pend, pt, ui);
}

/** Make room to the right of the latest bar for forward-looking drawings. */
export function withFutureViewport(
  chart: IChartApi,
  disp: Bar[],
  props: LenaChartProps,
  ui: PlacementUiCallbacks,
  series?: MainSeries,
): { props: LenaChartProps; ui: PlacementUiCallbacks } {
  if (props.tool === "gannSquareFixed" && series) {
    return {
      props: {
        ...props,
        onAddDrawing: (drawing) => {
          if (drawing.kind !== "gannSquareFixed") {
            props.onAddDrawing?.(drawing);
            return;
          }
          const a = chartToScreen(chart, series, drawing.a, disp);
          const b = chartToScreen(chart, series, drawing.b, disp);
          if (!a || !b) {
            props.onAddDrawing?.(drawing);
            return;
          }
          const corner = fixedGannInitialCorner(a, b);
          const logical = chart.timeScale().coordinateToLogical(corner.x);
          const price = series.coordinateToPrice(corner.y);
          if (logical == null || price == null || !Number.isFinite(logical) || !Number.isFinite(price)) {
            props.onAddDrawing?.(drawing);
            return;
          }
          props.onAddDrawing?.({
            ...drawing,
            b: {
              time: disp.length ? logicalToChartTime(disp, logical) : drawing.b.time,
              price,
            },
          });
        },
      },
      ui,
    };
  }
  if (
    props.tool !== "barsPattern" &&
    props.tool !== "forecast" &&
    props.tool !== "projection" &&
    props.tool !== "ghostFeed"
  ) {
    return { props, ui };
  }
  return {
    props: {
      ...props,
      onAddDrawing: (drawing) => {
        props.onAddDrawing?.(drawing);
        let end = drawing.b.time;
        if (drawing.kind === "projection") {
          for (const item of projectionChartPoints(drawing.points ?? [drawing.a, drawing.b], disp)) {
            end = Math.max(end, item.point.time);
          }
        }
        revealFutureDrawing(chart, disp, end);
      },
    },
    ui: {
      ...ui,
      setPending(next) {
        ui.setPending(next);
        if (next?.kind === "barsPattern" && next.points.length === 2 && disp.length) {
          const captured = captureBarsPattern(disp, next.points[0]!, next.points[1]!);
          if (captured) {
            revealFutureDrawing(
              chart,
              disp,
              logicalToChartTime(disp, disp.length + captured.candles.length),
            );
          }
        }
      },
    },
  };
}

export function handleToolOrLockChange(
  refs: LenaChartRefs,
  ui: PlacementUiCallbacks,
  drawingMode: boolean,
  isZoom: boolean,
): void {
  refs.freehandRef.current = null;
  if (refs.dragRef.current) {
    const drag = refs.dragRef.current;
    refs.dragRef.current = null;
    if (refs.propsRef.current.lockDrawings) {
      refs.propsRef.current.onReplaceDrawings?.(drag.undoBase);
    }
  }
  ui.setPending(null);
  ui.setDraftScreen(null);
  const p = refs.propsRef.current;
  ui.setHint(p.lockDrawings ? "" : initialToolHint(p.tool, drawingMode, isZoom));
}

export function handleDrawEscapeKey(
  refs: LenaChartRefs,
  ui: PlacementUiCallbacks,
  drawingMode: boolean,
  isZoom: boolean,
): boolean {
  if (refs.freehandRef.current) {
    refs.freehandRef.current = null;
    ui.setDraftScreen(null);
    return true;
  }
  if (refs.dragRef.current) {
    const drag = refs.dragRef.current;
    refs.dragRef.current = null;
    refs.propsRef.current.onReplaceDrawings?.(drag.undoBase);
    return true;
  }
  if (refs.pendingRef.current) {
    ui.setPending(null);
    ui.setDraftScreen(null);
    const p = refs.propsRef.current;
    ui.setHint(p.lockDrawings ? "" : initialToolHint(p.tool, drawingMode, isZoom));
    return true;
  }
  return false;
}

export type DrawEngineModule = typeof import("./lenaChartDrawEngine");
