import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./chartChrome.css";
import type { MouseEventParams, Time } from "./canvasChart";
import { DEFAULT_SCALE_PREFS } from "./scalePrefs";
import type { Bar } from "../data/ohlc";
import type { MainSeries } from "./rebuildSeries";
import { computeOhlcChangePct } from "./rebuildSeriesSanitize";
import { closePriceAtTime, linkedCrosshairAtTime } from "../lib/deskCrosshairLink";
import type { VolumeProfileMode } from "../lib/volumeProfile";
import type { LenaChartProps } from "./types";
import {
  PASS_TOOLS,
  type DraftScreenState,
  type LenaChartRefs,
  type PendingDrawing,
} from "./lenaChartTypes";
import type { DrawEngineModule } from "./lenaChartDrawEngine";
import { mountLenaChart } from "./lenaChartLifecycle";
import { useChartSeriesSync } from "./lenaChartEffects";
import { useChartOptionsSync } from "./lenaChartOptionsSync";

const LazyIndicatorLegend = lazy(() =>
  import("../components/IndicatorLegend").then((m) => ({ default: m.IndicatorLegend })),
);
const LazyChartOverlays = lazy(() =>
  import("./lenaChartOverlays").then((m) => ({ default: m.LenaChartOverlays })),
);

const noop = () => {};

let drawEngineCache: Promise<DrawEngineModule> | null = null;
const loadDrawEngineChunk = () => (drawEngineCache ??= import("./lenaChartDrawEngine"));

function emitOhlc(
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
  const c = d ? (d.close ?? d.value ?? 0) : NaN;
  if (!d || !Number.isFinite(c)) return;
  const idx =
    param.logical != null
      ? bars.length ? Math.min(bars.length - 1, Math.max(0, Math.round(param.logical))) : -1
      : displayBars.findIndex((b) => b.time === param.time);
  const b = idx >= 0 && idx < bars.length ? bars[idx] : undefined;
  const prev = idx > 0 && idx < bars.length ? bars[idx - 1].close : bars[0]?.close ?? c;
  onOhlc({
    o: Number.isFinite(d.open) ? d.open! : c,
    h: Number.isFinite(d.high) ? d.high! : c,
    l: Number.isFinite(d.low) ? d.low! : c,
    c,
    v: b && Number.isFinite(b.volume) ? b.volume : 0,
    chg: computeOhlcChangePct(c, prev),
  });
}

export function LenaChart(props: LenaChartProps) {
  const refs = useMemo<LenaChartRefs>(
    () => ({
      hostRef: { current: null },
      chartRef: { current: null },
      mainRef: { current: null },
      volRef: { current: null },
      extraRefs: { current: [] },
      barsRef: { current: props.bars.slice() },
      displayBarsRef: { current: props.bars },
      propsRef: { current: props },
      pendingRef: { current: null },
      dragRef: { current: null },
      freehandRef: { current: null },
      lastPriceLineRef: { current: DEFAULT_SCALE_PREFS.lastPriceLine },
      mountedRef: { current: true },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const rangeRafRef = useRef(0);
  const remoteCrosshairRef = useRef(false);
  const drawEngineRef = useRef<DrawEngineModule | null>(null);
  const prevPropBarsRef = useRef(props.bars);

  const [ready, setReady] = useState(false);
  const [viewTick, setViewTick] = useState(0);
  const [, setDrawEngineTick] = useState(0);
  const [pending, setPending] = useState<PendingDrawing | null>(null);
  const [draftScreen, setDraftScreen] = useState<DraftScreenState | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const [hint, setHint] = useState("");
  const [range, setRange] = useState("fit");
  const [crosshair, setCrosshair] = useState(DEFAULT_SCALE_PREFS.crosshair);
  const [lastPriceLine, setLastPriceLine] = useState(DEFAULT_SCALE_PREFS.lastPriceLine);
  const [sessionBreaks, setSessionBreaks] = useState(DEFAULT_SCALE_PREFS.sessionBreaks);
  const [volumeProfileMode, setVolumeProfileMode] = useState<VolumeProfileMode>(
    DEFAULT_SCALE_PREFS.volumeProfileMode,
  );
  const [vpFromTime, setVpFromTime] = useState<number | undefined>();
  const [vpToTime, setVpToTime] = useState<number | undefined>();
  const [vpAnchorTime, setVpAnchorTime] = useState<number | undefined>();

  refs.propsRef.current = props;
  refs.pendingRef.current = pending;
  refs.lastPriceLineRef.current = lastPriceLine;
  if (prevPropBarsRef.current !== props.bars) {
    prevPropBarsRef.current = props.bars;
    refs.barsRef.current = props.bars.slice();
  }

  const bumpViewTick = useCallback(() => {
    if (refs.mountedRef.current) setViewTick((n) => n + 1);
  }, [refs]);

  const ensureDrawEngine = useCallback(() => {
    if (drawEngineRef.current) return Promise.resolve(drawEngineRef.current);
    return loadDrawEngineChunk().then((eng) => {
      if (!drawEngineRef.current) {
        drawEngineRef.current = eng;
        if (refs.mountedRef.current) setDrawEngineTick((n) => n + 1);
      }
      return eng;
    });
  }, [refs]);

  const drawingMode = !PASS_TOOLS.has(props.tool) && props.tool !== "zoom";
  const isZoom = props.tool === "zoom";

  useEffect(() => {
    if (props.tool !== "cursor" || props.drawings.length > 0) void ensureDrawEngine();
  }, [props.tool, props.drawings.length, ensureDrawEngine]);

  const ui = useMemo(() => ({ setPending, setDraftScreen, setHint }), []);

  useEffect(() => {
    const el = refs.hostRef.current;
    if (!el) return;

    return mountLenaChart({
      el, refs, rangeRafRef, ui, setReady, setViewTick, setDraftScreen,
      createMoveHandler: (chart, isDisposed, scheduleDraft) => (param: MouseEventParams<Time>) => {
        const series = refs.mainRef.current;
        if (isDisposed() || !series) return;
        const p = refs.propsRef.current;
        const eng = drawEngineRef.current;
        if (eng && (refs.dragRef.current || refs.pendingRef.current)) {
          eng.handleDrawingCrosshairMove(chart, series, param, refs, scheduleDraft, setDraftScreen);
        }
        if (param.point) remoteCrosshairRef.current = false;
        if (p.onPublishLinkedCrosshair && p.paneId) {
          if (param.time == null) p.onPublishLinkedCrosshair(p.paneId, null);
          else {
            const price = param.paneIndex === 0 && param.point ? series.coordinateToPrice(param.point.y) : null;
            if (price !== null && Number.isFinite(price)) {
              p.onPublishLinkedCrosshair(p.paneId, Number(param.time), param.logical ?? undefined,
                { price, symbol: p.symbol });
            } else {
              p.onPublishLinkedCrosshair(p.paneId, Number(param.time), param.logical ?? undefined);
            }
          }
        }
        emitOhlc(series, param, refs.barsRef.current, refs.displayBarsRef.current, p.onOhlc);
      },
      createClickHandler: (chart, isDisposed, pressAtRef) => (param: MouseEventParams<Time>) => {
        const series = refs.mainRef.current;
        if (isDisposed() || !series || !param.point) return;
        const p = refs.propsRef.current;
        const pressAt = pressAtRef.current;
        pressAtRef.current = null;
        if (p.tool === "cursor" && !p.drawings.length) return;
        const tool = p.tool;
        const run = (eng: DrawEngineModule) => {
          if (isDisposed() || refs.mainRef.current !== series || refs.propsRef.current.tool !== tool) return;
          const ev = param.sourceEvent as MouseEvent | undefined;
          const openPath = tool === "path" || tool === "polyline";
          if (tool !== "zoom" && eng.clickWasDrag(pressAt, ev)) {
            if (openPath && refs.pendingRef.current) return;
            setPending(null);
            setDraftScreen(null);
            return;
          }
          if (
            openPath &&
            !refs.pendingRef.current &&
            ev &&
            ev.detail >= 2 &&
            refs.polylineFinishedAt != null &&
            Date.now() - refs.polylineFinishedAt < 1000
          ) {
            return;
          }
          const prep = eng.prepareChartClick(chart, series, refs, tool, param, pressAt, ui);
          if (!prep) return;
          const { curP, disp, pt, kind } = prep;
          const isText = eng.isTextAnnotationTool(tool);
          const placeKind = isText ? ("text" as const) : kind;
          const placement = eng.withFutureViewport(chart, disp, curP, ui, series);
          const clickUi = openPath
            ? {
                ...placement.ui,
                setPending: (next: PendingDrawing | null) => {
                  if (next === null && refs.pendingRef.current) refs.polylineFinishedAt = Date.now();
                  refs.pendingRef.current = next;
                  placement.ui.setPending(next);
                },
              }
            : placement.ui;
          eng.finishChartClick(placement.props, disp, refs.pendingRef.current, tool, kind, placeKind, pt, clickUi, {
            oneClick: isText || eng.isOneClickDrawKind(placeKind),
            vertB: placeKind === "vert" ? eng.vertSecondAnchor(pt, disp) : undefined,
            poly: eng.isPolylineDrawKind(kind),
            threeClick: eng.isThreeClickDrawKind(kind),
            project: openPath ? (point) => eng.chartToScreen(chart, series, point, disp) : undefined,
          });
        };
        if (drawEngineRef.current) run(drawEngineRef.current);
        else void ensureDrawEngine().then(run);
      },
    });
  }, [refs, ensureDrawEngine, ui]);

  useEffect(() => {
    const pulse = props.linkedCrosshair;
    const chart = refs.chartRef.current;
    const main = refs.mainRef.current;
    if (!ready || !chart || !props.paneId) return;
    if (pulse && pulse.source === props.paneId) {
      remoteCrosshairRef.current = false;
      return;
    }
    try {
      const linked = pulse && main
        ? linkedCrosshairAtTime(refs.displayBarsRef.current, pulse, props.symbol)
        : null;
      if (!linked || !main) {
        if (remoteCrosshairRef.current) chart.clearCrosshairPosition();
        remoteCrosshairRef.current = false;
        return;
      }
      let price = linked.price;
      const y = main.priceToCoordinate(price);
      if (pulse?.price !== undefined && (y === null || y < 0 || y > main.getPane().getHeight())) {
        price = closePriceAtTime(refs.displayBarsRef.current, Number(linked.time)) ?? price;
      }
      chart.setCrosshairPosition(price, linked.time, main);
      remoteCrosshairRef.current = true;
    } catch { /* chart not ready */ }
  }, [ready, props.linkedCrosshair, props.paneId, props.symbol, viewTick, refs]);

  useEffect(() => {
    if (drawEngineRef.current) {
      drawEngineRef.current.handleToolOrLockChange(refs, ui, drawingMode, isZoom);
      return;
    }
    setPending(null);
    setDraftScreen(null);
    if (props.lockDrawings) { setHint(""); return; }
    if (!drawingMode && !isZoom) {
      const t = props.tool;
      setHint(t === "cursor" || t === "cross" || t === "dot" ? "Click drawing to select · drag to move · Delete removes" : "");
      return;
    }
    if (drawingMode) setHint("Click first point");
    const tool = props.tool;
    void ensureDrawEngine().then((m) => {
      if (refs.mountedRef.current && refs.propsRef.current.tool === tool && !refs.propsRef.current.lockDrawings) {
        setHint(m.initialToolHint(tool, drawingMode, isZoom));
      }
    });
  }, [props.tool, drawingMode, isZoom, props.lockDrawings, ensureDrawEngine, refs, ui]);

  const sync = {
    ready, props, refs, viewTick, crosshair, lastPriceLine, sessionBreaks,
    volumeProfileMode, vpFromTime, vpToTime, vpAnchorTime,
    setCrosshair, setLastPriceLine, setSessionBreaks, setVolumeProfileMode,
    setVpFromTime, setVpToTime, setVpAnchorTime, setRange, bumpViewTick,
  };

  useChartSeriesSync({ ready, props, refs, sessionBreaks, bumpViewTick });
  useChartOptionsSync(sync);

  const onContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (!drawEngineRef.current) void ensureDrawEngine();
    setCtx({ x: e.clientX, y: e.clientY });
  }, [ensureDrawEngine]);

  const onCloseCtx = useCallback(() => setCtx(null), []);

  return (
    <div
      className={`chart-wrap lena-chart${drawingMode || isZoom ? " is-drawing" : ""}${props.replay?.enabled && props.replay.hideFuture ? " is-replay" : ""}`}
      onContextMenu={onContextMenu}
    >
      <div ref={refs.hostRef} className="chart-host" />
      <Suspense fallback={null}>
        <LazyIndicatorLegend
          symbol={props.symbol}
          interval={props.interval}
          compareSymbols={props.compareSymbols}
          live={props.live}
          ohlc={props.ohlc}
          magnet={props.magnet}
          indicators={props.indicators}
          onRemove={props.onRemoveIndicator ?? noop}
          onToggleVisible={(id) => props.onToggleIndicatorVisible?.(id)}
          onUpdate={props.onUpdateIndicator ?? noop}
          onReorder={props.onReorderIndicators}
          onRemoveCompare={props.onRemoveCompareSymbol}
          onReorderCompare={props.onReorderCompareSymbols}
        />
      </Suspense>
      {hint && <div className="draw-hint">{hint}</div>}
      <Suspense fallback={null}>
        <LazyChartOverlays
          sync={sync}
          range={range}
          rangeRafRef={rangeRafRef}
          drawEngine={drawEngineRef.current}
          ensureDrawEngine={ensureDrawEngine}
          ui={ui}
          draftScreen={draftScreen}
          drawingMode={drawingMode}
          isZoom={isZoom}
          placing={drawingMode || isZoom || !!pending}
          ctx={ctx}
          onContextMenu={onContextMenu}
          onCloseCtx={onCloseCtx}
        />
      </Suspense>
    </div>
  );
}
