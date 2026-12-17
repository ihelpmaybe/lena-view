import {
  createChart,
  type ChartOptions,
  type DeepPartial,
  type IChartApi,
  type MouseEventParams,
  type Time,
} from "lightweight-charts";
import { LENA_CHART_DEFAULTS, mergeChartOptions } from "./chartDefaults";
import { isPatternDrawTool } from "../lib/patternTools";
import {
  commitVertexDrawing,
  createPointerStrokeHandlers,
  type PlacementUiCallbacks,
} from "./lenaChartDrawingHandlers";
import type { DraftScreenState, LenaChartRefs } from "./lenaChartTypes";

type MountChartArgs = {
  el: HTMLDivElement;
  refs: LenaChartRefs;
  rangeRafRef: { current: number };
  ui: PlacementUiCallbacks;
  setReady: (v: boolean) => void;
  setViewTick: (updater: (n: number) => number) => void;
  setDraftScreen: (next: DraftScreenState | null) => void;
  createMoveHandler: (
    chart: IChartApi,
    isDisposed: () => boolean,
    scheduleDraft: (fn: () => void) => void,
  ) => (param: MouseEventParams<Time>) => void;
  createClickHandler: (
    chart: IChartApi,
    isDisposed: () => boolean,
    pressAtRef: { current: { x: number; y: number } | null },
  ) => (param: MouseEventParams<Time>) => void;
};

/**
 * Mount a Lightweight Charts v5 instance, wire all DOM/chart/ResizeObserver listeners,
 * and return a leak-free teardown callback that unsubscribes every listener and RAF.
 */
export function mountLenaChart({
  el,
  refs,
  rangeRafRef,
  ui,
  setReady,
  setViewTick,
  setDraftScreen,
  createMoveHandler,
  createClickHandler,
}: MountChartArgs): () => void {
  refs.mountedRef.current = true;
  let disposed = false;

  const chart = createChart(
    el,
    mergeChartOptions(
      LENA_CHART_DEFAULTS,
      refs.propsRef.current.chartOptions,
    ) as DeepPartial<ChartOptions>,
  );
  refs.chartRef.current = chart;
  setReady(true);

  let bumpRaf1 = 0;
  let bumpRaf2 = 0;
  let wheelRaf = 0;
  let draftRaf = 0;

  const bump = () => {
    if (!disposed) setViewTick((n) => n + 1);
  };
  const bumpAfterPaint = () => {
    if (disposed) return;
    cancelAnimationFrame(bumpRaf1);
    cancelAnimationFrame(bumpRaf2);
    bumpRaf1 = requestAnimationFrame(() => {
      if (disposed) return;
      bumpRaf2 = requestAnimationFrame(bump);
    });
  };
  const scheduleDraft = (fn: () => void) => {
    cancelAnimationFrame(draftRaf);
    draftRaf = requestAnimationFrame(() => {
      if (!disposed) fn();
    });
  };

  const ts = chart.timeScale();
  ts.subscribeVisibleLogicalRangeChange(bumpAfterPaint);
  ts.subscribeVisibleTimeRangeChange(bumpAfterPaint);
  ts.subscribeSizeChange(bump);

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => bumpAfterPaint());
    resizeObserver.observe(el);
  }

  const chartEl = chart.chartElement();
  const onWheel = () => {
    cancelAnimationFrame(wheelRaf);
    wheelRaf = requestAnimationFrame(bumpAfterPaint);
  };
  chartEl.addEventListener("wheel", onWheel, { passive: true });

  const pressAtRef: { current: { x: number; y: number } | null } = { current: null };
  const pointerHandlers = createPointerStrokeHandlers(
    chartEl,
    refs,
    setDraftScreen,
    bumpAfterPaint,
    pressAtRef,
  );
  chartEl.addEventListener("pointerdown", pointerHandlers.onPointerDown);
  chartEl.addEventListener("pointermove", pointerHandlers.onPointerMoveStroke);
  chartEl.addEventListener("pointerup", pointerHandlers.onPointerUp);
  chartEl.addEventListener("pointercancel", pointerHandlers.onPointerCancel);

  const tryFinishOpenPolyline = () => {
    if (isPatternDrawTool(refs.propsRef.current.tool)) return;
    const pend = refs.pendingRef.current;
    if (!pend || pend.kind !== "polyline" || pend.points.length < 2) return;
    commitVertexDrawing(refs.propsRef.current, pend.kind, pend.points, ui);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") tryFinishOpenPolyline();
  };
  const onDblClick = (e: MouseEvent) => {
    if (isPatternDrawTool(refs.propsRef.current.tool)) return;
    if (refs.pendingRef.current?.kind === "polyline") {
      e.preventDefault();
      tryFinishOpenPolyline();
    }
  };
  window.addEventListener("keydown", onKeyDown);
  chartEl.addEventListener("dblclick", onDblClick);

  const isDisposed = () => disposed;
  const onMove = createMoveHandler(chart, isDisposed, scheduleDraft);
  const onClick = createClickHandler(chart, isDisposed, pressAtRef);
  chart.subscribeCrosshairMove(onMove);
  chart.subscribeClick(onClick);

  return () => {
    disposed = true;
    refs.mountedRef.current = false;
    cancelAnimationFrame(bumpRaf1);
    cancelAnimationFrame(bumpRaf2);
    cancelAnimationFrame(wheelRaf);
    cancelAnimationFrame(draftRaf);
    cancelAnimationFrame(rangeRafRef.current);
    resizeObserver?.disconnect();
    ts.unsubscribeVisibleLogicalRangeChange(bumpAfterPaint);
    ts.unsubscribeVisibleTimeRangeChange(bumpAfterPaint);
    ts.unsubscribeSizeChange(bump);
    chartEl.removeEventListener("wheel", onWheel);
    chartEl.removeEventListener("pointerdown", pointerHandlers.onPointerDown);
    chartEl.removeEventListener("pointermove", pointerHandlers.onPointerMoveStroke);
    chartEl.removeEventListener("pointerup", pointerHandlers.onPointerUp);
    chartEl.removeEventListener("pointercancel", pointerHandlers.onPointerCancel);
    window.removeEventListener("keydown", onKeyDown);
    chartEl.removeEventListener("dblclick", onDblClick);
    chart.unsubscribeCrosshairMove(onMove);
    chart.unsubscribeClick(onClick);
    chart.remove();
    refs.chartRef.current = null;
    refs.mainRef.current = null;
    refs.volRef.current = null;
    refs.extraRefs.current = [];
    refs.freehandRef.current = null;
    refs.dragRef.current = null;
    refs.pendingRef.current = null;
    setReady(false);
  };
}
