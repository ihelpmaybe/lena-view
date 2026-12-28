import {
  createChart,
  type ChartOptions,
  type DeepPartial,
  type IChartApi,
  type MouseEventParams,
  type Time,
} from "./canvasChart";
import { LENA_CHART_DEFAULTS, mergeChartOptions } from "./chartDefaults";
import { readVolHeightRatio, saveVolPaneHeightRatio } from "./volumePane";
import type { PlacementUiCallbacks } from "./lenaChartDrawingHandlers";
import { PASS_TOOLS, type DraftScreenState, type LenaChartRefs } from "./lenaChartTypes";
import { cleanPolylinePoints, polylineHint } from "../lib/polylineFinish";

type DrawEngine = typeof import("./lenaChartDrawEngine");
type StrokeHandlers = ReturnType<DrawEngine["createPointerStrokeHandlers"]>;

const PATTERN_TOOLS = new Set([
  "abcdPattern",
  "xabcdPattern",
  "cypherPattern",
  "threeDrives",
  "headShoulders",
  "elliottImpulse",
  "elliottCorrection",
  "elliottTriangle",
  "elliottDoubleCombo",
  "elliottTripleCombo",
  "timeCycles",
  "cyclicLines",
]);

const FREEHAND_TOOLS = new Set(["highlighter", "brush"]);

let cachedDrawEngine: DrawEngine | null = null;
let drawEnginePromise: Promise<DrawEngine> | null = null;

function loadDrawEngine(): Promise<DrawEngine> {
  if (cachedDrawEngine) return Promise.resolve(cachedDrawEngine);
  if (!drawEnginePromise) {
    drawEnginePromise = import("./lenaChartDrawEngine")
      .then((m) => {
        cachedDrawEngine = m;
        return m;
      })
      .catch((err) => {
        drawEnginePromise = null;
        throw err;
      });
  }
  return drawEnginePromise;
}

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
 * Mount a native canvas renderer instance, wire all DOM/chart/ResizeObserver listeners,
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
    () => {
      const p = refs.propsRef.current;
      return PASS_TOOLS.has(p.tool) && !refs.dragRef.current && !refs.freehandRef.current;
    },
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
  let strokeHandlers: StrokeHandlers | null = null;

  const getStrokeHandlers = (): StrokeHandlers | null => {
    if (strokeHandlers) return strokeHandlers;
    if (!cachedDrawEngine) return null;
    strokeHandlers = cachedDrawEngine.createPointerStrokeHandlers(
      chartEl,
      refs,
      setDraftScreen,
      bumpAfterPaint,
      pressAtRef,
    );
    return strokeHandlers;
  };

  const onPointerDown = (e: PointerEvent) => {
    const sh = getStrokeHandlers();
    if (sh) {
      sh.onPointerDown(e);
      return;
    }
    pressAtRef.current = { x: e.clientX, y: e.clientY };
    const p = refs.propsRef.current;
    if (FREEHAND_TOOLS.has(p.tool) && !p.lockDrawings) {
      void loadDrawEngine().then((eng) => {
        if (disposed) return;
        const next =
          strokeHandlers ??
          (strokeHandlers = eng.createPointerStrokeHandlers(
            chartEl,
            refs,
            setDraftScreen,
            bumpAfterPaint,
            pressAtRef,
          ));
        next.onPointerDown(e);
      });
    }
  };

  const onPointerMoveStroke = (e: PointerEvent) => {
    if (!refs.freehandRef.current) return;
    getStrokeHandlers()?.onPointerMoveStroke(e);
  };

  const onPointerUp = (e: PointerEvent) => {
    const sh = getStrokeHandlers();
    if (sh) {
      sh.onPointerUp(e);
      return;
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
    const sh = getStrokeHandlers();
    if (sh) {
      sh.onPointerCancel(e);
      return;
    }
    if (refs.dragRef.current) {
      const drag = refs.dragRef.current;
      refs.dragRef.current = null;
      refs.propsRef.current.onReplaceDrawings?.(drag.undoBase);
    }
    pressAtRef.current = null;
  };

  chartEl.addEventListener("pointerdown", onPointerDown);
  chartEl.addEventListener("pointermove", onPointerMoveStroke);
  chartEl.addEventListener("pointerup", onPointerUp);
  chartEl.addEventListener("pointercancel", onPointerCancel);

  const tryFinishOpenPolyline = () => {
    const propsNow = refs.propsRef.current;
    if (PATTERN_TOOLS.has(propsNow.tool) || propsNow.lockDrawings) return;
    const pend = refs.pendingRef.current;
    if (!pend || (pend.kind !== "polyline" && pend.kind !== "path")) return;
    const kind = pend.kind;
    const pts = cleanPolylinePoints(pend.points);
    if (pts.length < 2) {
      ui.setHint(polylineHint(kind, pts.length));
      return;
    }
    const finish = (eng: DrawEngine) => {
      if (disposed || refs.pendingRef.current !== pend) return;
      refs.pendingRef.current = null;
      refs.polylineFinishedAt = Date.now();
      cancelAnimationFrame(draftRaf);
      eng.commitVertexDrawing(refs.propsRef.current, kind, pts, ui);
    };
    if (cachedDrawEngine) {
      finish(cachedDrawEngine);
      return;
    }
    void loadDrawEngine().then(finish);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }
    if (e.key === "Enter") {
      if (refs.propsRef.current.tool === "barsPattern") {
        const pend = refs.pendingRef.current;
        if (pend?.kind === "barsPattern" && pend.points.length >= 2 && !refs.propsRef.current.lockDrawings) {
          e.preventDefault();
          if (e.repeat) return;
          const finish = (eng: DrawEngine) => {
            if (disposed || refs.pendingRef.current !== pend) return;
            if (eng.finishBarsPatternAfterLatest(refs, ui)) cancelAnimationFrame(draftRaf);
          };
          if (cachedDrawEngine) finish(cachedDrawEngine);
          else void loadDrawEngine().then(finish);
        }
        return;
      }
      const pendingKind = refs.pendingRef.current?.kind;
      if (
        (pendingKind === "polyline" || pendingKind === "path") &&
        !PATTERN_TOOLS.has(refs.propsRef.current.tool)
      ) {
        e.preventDefault();
      }
      tryFinishOpenPolyline();
    } else if (
      e.key === "Backspace" &&
      refs.pendingRef.current &&
      (refs.pendingRef.current.kind === "polyline" || refs.pendingRef.current.kind === "path") &&
      (refs.propsRef.current.tool === "polyline" || refs.propsRef.current.tool === "path") &&
      !refs.propsRef.current.lockDrawings
    ) {
      e.preventDefault();
      const pend = refs.pendingRef.current;
      const points = pend.points.slice(0, -1);
      const next = points.length ? { ...pend, points } : null;
      refs.pendingRef.current = next;
      ui.setPending(next);
      ui.setDraftScreen(null);
      ui.setHint(
        next
          ? polylineHint(pend.kind === "path" ? "path" : "polyline", points.length)
          : "Click first point",
      );
    } else if (e.key === "Escape" && (refs.pendingRef.current || refs.freehandRef.current)) {
      refs.pendingRef.current = null;
      refs.freehandRef.current = null;
      ui.setPending(null);
      ui.setDraftScreen(null);
      ui.setHint("");
    }
  };
  const onDblClick = (e: MouseEvent) => {
    if (PATTERN_TOOLS.has(refs.propsRef.current.tool)) return;
    const kind = refs.pendingRef.current?.kind;
    if (kind === "polyline" || kind === "path") {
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
    chartEl.removeEventListener("pointerdown", onPointerDown);
    chartEl.removeEventListener("pointermove", onPointerMoveStroke);
    chartEl.removeEventListener("pointerup", onPointerUp);
    chartEl.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("keydown", onKeyDown);
    chartEl.removeEventListener("dblclick", onDblClick);
    chart.unsubscribeCrosshairMove(onMove);
    chart.unsubscribeClick(onClick);
    try {
      chart.remove();
    } catch {
      /* already removed */
    }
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
