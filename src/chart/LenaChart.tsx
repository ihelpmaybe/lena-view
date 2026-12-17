import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./chartChrome.css";
import type { IChartApi, ISeriesApi, MouseEventParams, Time } from "lightweight-charts";
import { IndicatorLegend } from "../components/IndicatorLegend";
import { toolToKind } from "./DrawingLayer";
import { profileBinsForDrawing } from "./volumeProfileDrawings";
import { chartPointForPlacement } from "./coords";
import { DEFAULT_SCALE_PREFS } from "./scalePrefs";
import type { Bar } from "../data/ohlc";
import type { ExtraSeries, MainSeries } from "./rebuildSeries";
import { decimateDrawingsForViewport } from "./overlayDecimate";
import { closePriceAtTime } from "../lib/deskCrosshairLink";
import {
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
import { menuVolumeProfileBins, type VolumeProfileMode } from "../lib/volumeProfile";
import type { LenaChartProps } from "./types";
import {
  PASS_TOOLS,
  type DraftScreenState,
  type DragDrawingState,
  type FreehandStrokeState,
  type LenaChartRefs,
  type PendingDrawing,
} from "./lenaChartTypes";
import {
  applyDefaultViewportToChart,
  applyTimeRangeToChart,
  initialToolHint,
} from "./lenaChartHints";
import {
  captureVisibleVpRange,
  exportMenuVolumeProfileBins,
} from "./lenaChartVolumeProfile";
import {
  beginMoveDrawingOnChart,
  buildDraftScreenPreview,
  handleSpecialMultiClickTool,
} from "./lenaChartDrawingHandlers";
import {
  applyDrawingDragMove,
  commitOneClickDrawing,
  emitCrosshairOhlc,
  handlePickOrRemoveClick,
  handleZoomToolClick,
  stepPolylinePlacement,
  stepThreeClickPlacement,
  stepTwoClickPlacement,
} from "./lenaChartPlacement";
import { mountLenaChart } from "./lenaChartLifecycle";
import { useChartSeriesSync } from "./lenaChartEffects";
import { useChartOptionsSync } from "./lenaChartOptionsSync";
import { LenaChartOverlays } from "./lenaChartOverlays";

export function LenaChart(props: LenaChartProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainRef = useRef<MainSeries | null>(null);
  const volRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const extraRefs = useRef<ExtraSeries[]>([]);
  const barsRef = useRef<Bar[]>(props.bars.slice());
  const displayBarsRef = useRef<Bar[]>(props.bars);
  const propsRef = useRef(props);
  const pendingRef = useRef<PendingDrawing | null>(null);
  const dragRef = useRef<DragDrawingState | null>(null);
  const freehandRef = useRef<FreehandStrokeState | null>(null);
  const lastPriceLineRef = useRef<boolean>(DEFAULT_SCALE_PREFS.lastPriceLine);
  const mountedRef = useRef(true);
  const rangeRafRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [viewTick, setViewTick] = useState(0);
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

  propsRef.current = props;
  pendingRef.current = pending;
  lastPriceLineRef.current = lastPriceLine;

  const prevPropBarsRef = useRef(props.bars);
  if (prevPropBarsRef.current !== props.bars) {
    prevPropBarsRef.current = props.bars;
    barsRef.current = props.bars.slice();
  }

  const refs = useMemo<LenaChartRefs>(
    () => ({
      hostRef,
      chartRef,
      mainRef,
      volRef,
      extraRefs,
      barsRef,
      displayBarsRef,
      propsRef,
      pendingRef,
      dragRef,
      freehandRef,
      lastPriceLineRef,
      mountedRef,
    }),
    [],
  );

  const bumpViewTick = useCallback(() => {
    if (mountedRef.current) setViewTick((n) => n + 1);
  }, []);

  const drawingMode = !PASS_TOOLS.has(props.tool) && props.tool !== "zoom";
  const isZoom = props.tool === "zoom";

  // Mount chart once with full subscription, ResizeObserver, RAF, and pointer cleanup.
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ui = { setPending, setDraftScreen, setHint };

    return mountLenaChart({
      el,
      refs,
      rangeRafRef,
      ui,
      setReady,
      setViewTick,
      setDraftScreen,
      createMoveHandler: (chart, isDisposed, scheduleDraft) => (param: MouseEventParams<Time>) => {
        if (isDisposed()) return;
        const p = propsRef.current;
        const series = mainRef.current;
        if (!series) return;

        if (dragRef.current) applyDrawingDragMove(dragRef.current, series, param, p);

        const pend = pendingRef.current;
        if (
          pend &&
          !isOneClickDrawKind(pend.kind) &&
          !isTextAnnotationTool(p.tool) &&
          param.point &&
          param.time != null
        ) {
          const point = param.point;
          const time = param.time;
          scheduleDraft(() => {
            if (mainRef.current !== series) return;
            const preview = buildDraftScreenPreview(
              chart,
              series,
              propsRef.current,
              displayBarsRef.current,
              pend,
              point,
              time,
            );
            if (preview) setDraftScreen(preview);
          });
        }

        if (p.onPublishLinkedCrosshair && p.paneId) {
          if (param.time == null) p.onPublishLinkedCrosshair(p.paneId, null);
          else p.onPublishLinkedCrosshair(p.paneId, Number(param.time), param.logical ?? undefined);
        }

        emitCrosshairOhlc(series, param, barsRef.current, displayBarsRef.current, p.onOhlc);
      },
      createClickHandler: (chart, isDisposed, pressAtRef) => (param: MouseEventParams<Time>) => {
        if (isDisposed()) return;
        const p = propsRef.current;
        const series = mainRef.current;
        if (!series || !param.point) return;

        const tool = p.tool;
        if (tool === "zoom") {
          handleZoomToolClick(chart, param, p);
          return;
        }

        const ev = param.sourceEvent as MouseEvent | undefined;
        if ((tool === "remove" || isPickDrawTool(tool)) && !p.lockDrawings) {
          if (!clickWasDrag(pressAtRef.current, ev)) {
            handlePickOrRemoveClick(chart, mainRef.current, displayBarsRef.current, p, param.point);
          }
          pressAtRef.current = null;
          return;
        }

        if (PASS_TOOLS.has(tool) || p.lockDrawings || isFreehandDrawTool(tool)) return;
        if (clickWasDrag(pressAtRef.current, ev)) {
          pressAtRef.current = null;
          setPending(null);
          setDraftScreen(null);
          return;
        }
        pressAtRef.current = null;

        const time = param.time ?? chart.timeScale().coordinateToTime(param.point.x) ?? null;
        if (time == null) return;
        const pt = chartPointForPlacement(
          chart,
          series,
          param.point,
          time,
          p.magnet,
          displayBarsRef.current,
          { clampToBars: Boolean(p.replay?.enabled && p.replay.hideFuture) },
        );
        if (!pt) return;

        const kind = toolToKind(tool);
        const placeKind = isTextAnnotationTool(tool) ? ("text" as const) : kind;

        if (tool === "anchoredVp") {
          commitOneClickDrawing(p, "vpAnchored", pt, pt, ui);
          return;
        }

        if (isOneClickDrawKind(placeKind) || isTextAnnotationTool(tool) || isArrowOneClickTool(tool)) {
          const disp = displayBarsRef.current;
          const b =
            placeKind === "horz" || placeKind === "horzRay"
              ? horzSecondAnchor(pt, disp)
              : placeKind === "vert"
                ? vertSecondAnchor(pt, disp)
                : pt;
          commitOneClickDrawing(p, placeKind, pt, b, ui);
          return;
        }

        const pend = pendingRef.current;
        if (handleSpecialMultiClickTool(p, displayBarsRef.current, pend, pt, ui)) return;
        if (isPolylineDrawKind(kind)) {
          stepPolylinePlacement(p, kind, pend, pt, ui);
          return;
        }
        if (isThreeClickDrawKind(kind)) {
          stepThreeClickPlacement(p, kind, pend, pt, ui);
          return;
        }
        stepTwoClickPlacement(p, kind, pend, pt, ui);
      },
    });
  }, [refs]);

  // Linked crosshair mirror across dual-layout panes
  useEffect(() => {
    if (!ready || !chartRef.current || !mainRef.current) return;
    const pulse = props.linkedCrosshair;
    const paneId = props.paneId;
    if (!pulse || !paneId || pulse.source === paneId) return;
    const price = closePriceAtTime(displayBarsRef.current, Number(pulse.time));
    if (price == null) return;
    try {
      chartRef.current.setCrosshairPosition(price, pulse.time, mainRef.current);
    } catch {
      /* chart not ready */
    }
  }, [ready, props.linkedCrosshair, props.paneId]);

  // Reset pending/drag/freehand when tool changes
  useEffect(() => {
    freehandRef.current = null;
    dragRef.current = null;
    setPending(null);
    setDraftScreen(null);
    setHint(initialToolHint(props.tool, drawingMode, isZoom));
  }, [props.tool, drawingMode, isZoom]);

  useChartSeriesSync({ ready, props, refs, sessionBreaks, bumpViewTick });

  useChartOptionsSync({
    ready,
    props,
    refs,
    viewTick,
    crosshair,
    lastPriceLine,
    sessionBreaks,
    volumeProfileMode,
    vpFromTime,
    vpToTime,
    vpAnchorTime,
    setCrosshair,
    setLastPriceLine,
    setSessionBreaks,
    setVolumeProfileMode,
    setVpFromTime,
    setVpToTime,
    setVpAnchorTime,
    setRange,
    bumpViewTick,
  });

  const applyRange = (key: string) => {
    setRange(key);
    if (applyTimeRangeToChart(chartRef.current, barsRef.current, key)) {
      cancelAnimationFrame(rangeRafRef.current);
      rangeRafRef.current = requestAnimationFrame(bumpViewTick);
    }
  };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setCtx({ x: e.clientX, y: e.clientY });
  };

  const chart = ready ? chartRef.current : null;
  const series = ready ? mainRef.current : null;

  const resetScalePrefs = () => {
    props.onAutoScale?.(true);
    props.onLogScale?.(false);
    props.onPctScale?.(false);
    props.onInvertScale?.(false);
    setCrosshair(true);
    setLastPriceLine(true);
    setSessionBreaks(DEFAULT_SCALE_PREFS.sessionBreaks);
    setVolumeProfileMode(DEFAULT_SCALE_PREFS.volumeProfileMode);
    setVpFromTime(undefined);
    setVpToTime(undefined);
    setVpAnchorTime(undefined);
  };

  const vpBins = menuVolumeProfileBins(
    volumeProfileMode,
    displayBarsRef.current,
    vpFromTime,
    vpToTime,
    vpAnchorTime,
  );
  const visibleDrawings = props.drawings.filter((d) => !d.hidden);
  const overlayDrawings =
    props.hideDrawings || !chart
      ? []
      : decimateDrawingsForViewport(
          visibleDrawings,
          displayBarsRef.current,
          chart.timeScale().getVisibleLogicalRange(),
          hostRef.current?.clientWidth ?? 0,
          props.selectedDrawingId,
        );
  const selectedVpFixed = props.drawings.find(
    (d) => d.id === props.selectedDrawingId && d.kind === "vpFixed",
  );
  const bucketPaneBins = selectedVpFixed
    ? profileBinsForDrawing(selectedVpFixed, displayBarsRef.current)
    : [];

  return (
    <div
      className={`chart-wrap lena-chart${drawingMode || isZoom ? " is-drawing" : ""}${props.replay?.enabled && props.replay.hideFuture ? " is-replay" : ""}`}
      onContextMenu={onContextMenu}
    >
      <div ref={hostRef} className="chart-host" />

      <IndicatorLegend
        symbol={props.symbol}
        interval={props.interval}
        compareSymbols={props.compareSymbols}
        live={props.live}
        ohlc={props.ohlc}
        magnet={props.magnet}
        indicators={props.indicators}
        onRemove={(id) => props.onRemoveIndicator?.(id)}
        onToggleVisible={(id) => props.onToggleIndicatorVisible?.(id)}
        onUpdate={(id, patch) => props.onUpdateIndicator?.(id, patch)}
        onReorder={(fromId, toId) => props.onReorderIndicators?.(fromId, toId)}
        onRemoveCompare={(sym) => props.onRemoveCompareSymbol?.(sym)}
        onReorderCompare={(fromSym, toSym) => props.onReorderCompareSymbols?.(fromSym, toSym)}
      />

      {hint && <div className="draw-hint">{hint}</div>}

      <LenaChartOverlays
        props={props}
        chart={chart}
        series={series}
        displayBars={displayBarsRef.current}
        viewTick={viewTick}
        range={range}
        crosshair={crosshair}
        lastPriceLine={lastPriceLine}
        sessionBreaks={sessionBreaks}
        volumeProfileMode={volumeProfileMode}
        vpFromTime={vpFromTime}
        vpToTime={vpToTime}
        vpBins={vpBins}
        visibleDrawings={visibleDrawings}
        overlayDrawings={overlayDrawings}
        bucketPaneBins={bucketPaneBins}
        draftScreen={draftScreen}
        placing={drawingMode || isZoom || !!pending}
        ctx={ctx}
        onApplyRange={applyRange}
        onCrosshair={setCrosshair}
        onLastPriceLine={setLastPriceLine}
        onSessionBreaks={setSessionBreaks}
        onVolumeProfileMode={(mode) => {
          const r = captureVisibleVpRange(chartRef.current, displayBarsRef.current);
          if (mode === "fixed" && r) {
            setVpFromTime(r.from);
            setVpToTime(r.to);
          } else if (mode === "anchored" && r) {
            setVpAnchorTime(r.from);
          }
          setVolumeProfileMode(mode);
          bumpViewTick();
        }}
        onExportProfileBins={() =>
          exportMenuVolumeProfileBins(
            props.symbol,
            volumeProfileMode,
            displayBarsRef.current,
            vpFromTime,
            vpToTime,
            vpAnchorTime,
          )
        }
        onResetScale={resetScalePrefs}
        onResetView={() => applyDefaultViewportToChart(chartRef.current, barsRef.current.length)}
        onStartMoveDrawing={(id, client) => beginMoveDrawingOnChart(refs, id, client)}
        onContextMenu={onContextMenu}
        onCloseCtx={() => setCtx(null)}
      />
    </div>
  );
}
