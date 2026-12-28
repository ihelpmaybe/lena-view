import { lazy, Suspense, useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import type { IChartApi, Time } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import type { ProfileBin, VolumeProfileMode } from "../lib/volumeProfile";
import { LazyContextMenu } from "./LazyContextMenu";
import { LazyDrawingLayer } from "./LazyDrawingLayer";
import { LazyPriceScaleDock } from "./LazyPriceScaleDock";
import { LazyTimeRangeBar } from "./LazyTimeRangeBar";
import type { DrawEngineModule } from "./lenaChartDrawEngine";
import { applyDefaultViewportToChart } from "./lenaChartHints";
import type { DraftScreenState, LenaChartRefs } from "./lenaChartTypes";
import { DEFAULT_SCALE_PREFS } from "./scalePrefs";
import type { LenaChartProps } from "./types";

const RANGE_BAR_COUNTS: Record<string, number> = {
  "1D": 24,
  "5D": 120,
  "1M": 180,
  "3M": 360,
  "6M": 420,
  YTD: 200,
  "1Y": 280,
  "5Y": 500,
};

function applyOverlayTimeRange(
  chart: IChartApi | null,
  bars: readonly Bar[],
  key: string,
): boolean {
  if (!chart || !bars.length) return false;
  try {
    const ts = chart.timeScale();
    if (key === "All" || key === "fit" || bars.length < 2) {
      ts.fitContent();
      return true;
    }
    const n = Math.max(1, Math.min(bars.length, RANGE_BAR_COUNTS[key] ?? 100));
    ts.setVisibleLogicalRange({ from: Math.max(0, bars.length - n), to: bars.length + 2 });
    return true;
  } catch {
    return false;
  }
}

type VolumeProfileMod = typeof import("./lenaChartVolumeProfile");

let vpModCache: Promise<VolumeProfileMod> | null = null;
const loadVolumeProfileChunk = () => (vpModCache ??= import("./lenaChartVolumeProfile"));

const LazyReplayScrubber = lazy(() =>
  import("./ReplayScrubber").then((m) => ({ default: m.ReplayScrubber })),
);
const LazySessionGapBands = lazy(() =>
  import("./SessionGapBands").then((m) => ({ default: m.SessionGapBands })),
);
const LazyVolumeProfileBucketPane = lazy(() =>
  import("./VolumeProfileBucketPane").then((m) => ({ default: m.VolumeProfileBucketPane })),
);
const LazyVolumeProfileHistogramOverlay = lazy(() =>
  import("./VolumeProfileHistogramOverlay").then((m) => ({
    default: m.VolumeProfileHistogramOverlay,
  })),
);
const LazyVolumeProfileDrawingOverlays = lazy(() =>
  import("./volumeProfileDrawings").then((m) => ({ default: m.VolumeProfileDrawingOverlays })),
);

function clampContextMenuPoint(x: number, y: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x, y };
  return {
    x: Math.max(8, Math.min(x, window.innerWidth - 204)),
    y: Math.max(8, Math.min(y, window.innerHeight - 260)),
  };
}

function captureVisibleVpRange(
  chart: IChartApi | null,
  bars: readonly Bar[],
): { from: number; to: number } | null {
  if (!chart || !bars.length) return null;
  try {
    const vr = chart.timeScale().getVisibleLogicalRange();
    if (!vr) return null;
    const i0 = Math.max(0, Math.min(bars.length - 1, Math.floor(vr.from)));
    const i1 = Math.max(0, Math.min(bars.length - 1, Math.ceil(vr.to)));
    const from = bars[i0]?.time as number | undefined;
    const to = bars[i1]?.time as number | undefined;
    return from != null && to != null ? { from, to } : null;
  } catch {
    return null;
  }
}

function resolveVpRightX(
  chart: IChartApi | null,
  mode: VolumeProfileMode,
  vpFromTime: number | undefined,
  vpToTime: number | undefined,
): number | null {
  if (!chart || mode !== "fixed" || vpFromTime == null || vpToTime == null) return null;
  try {
    const xA = chart.timeScale().timeToCoordinate(vpFromTime as Time);
    const xB = chart.timeScale().timeToCoordinate(vpToTime as Time);
    const plotW = chart.timeScale().width();
    if (xA == null && xB == null) return plotW;
    if (xA == null) return xB;
    if (xB == null) return xA;
    return Math.min(plotW, Math.max(xA, xB));
  } catch {
    return null;
  }
}

export type ChartSyncBag = {
  ready: boolean;
  props: LenaChartProps;
  refs: LenaChartRefs;
  viewTick: number;
  crosshair: boolean;
  lastPriceLine: boolean;
  sessionBreaks: boolean;
  volumeProfileMode: VolumeProfileMode;
  vpFromTime: number | undefined;
  vpToTime: number | undefined;
  vpAnchorTime: number | undefined;
  setCrosshair: (v: boolean) => void;
  setLastPriceLine: (v: boolean) => void;
  setSessionBreaks: (v: boolean) => void;
  setVolumeProfileMode: (v: VolumeProfileMode) => void;
  setVpFromTime: (v: number | undefined) => void;
  setVpToTime: (v: number | undefined) => void;
  setVpAnchorTime: (v: number | undefined) => void;
  setRange: (v: string) => void;
  bumpViewTick: () => void;
};

export type OverlaysProps = {
  sync: ChartSyncBag;
  range: string;
  rangeRafRef: { current: number };
  drawEngine: DrawEngineModule | null;
  ensureDrawEngine: () => Promise<DrawEngineModule>;
  ui: {
    setPending: (next: import("./lenaChartTypes").PendingDrawing | null) => void;
    setDraftScreen: (
      next:
        | DraftScreenState
        | null
        | ((prev: DraftScreenState | null) => DraftScreenState | null),
    ) => void;
    setHint: (next: string) => void;
  };
  draftScreen: DraftScreenState | null;
  drawingMode: boolean;
  isZoom: boolean;
  placing: boolean;
  ctx: { x: number; y: number } | null;
  onContextMenu: (e: ReactMouseEvent) => void;
  onCloseCtx: () => void;
};

/** Chart chrome, volume profile overlays, drawing layer, and context menu. */
export function LenaChartOverlays({
  sync,
  range,
  rangeRafRef,
  drawEngine,
  ensureDrawEngine,
  ui,
  draftScreen,
  drawingMode,
  isZoom,
  placing,
  ctx,
  onContextMenu,
  onCloseCtx,
}: OverlaysProps) {
  const {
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
  } = sync;

  const [vpMod, setVpMod] = useState<VolumeProfileMod | null>(null);

  const chart = ready ? refs.chartRef.current : null;
  const series = ready ? refs.mainRef.current : null;
  const displayBars = refs.displayBarsRef.current;
  const hostWidth = refs.hostRef.current?.clientWidth ?? 0;

  const visibleDrawings = props.drawings.filter((d) => !d.hidden);
  const hasVpDrawings =
    !props.hideDrawings &&
    visibleDrawings.some((d) => d.kind === "vpFixed" || d.kind === "vpAnchored");

  useEffect(() => {
    const needsVisible = props.indicators.some(
      (ind) => ind.name === "Volume Profile Visible Range" && ind.visible !== false,
    );
    if ((volumeProfileMode !== "off" || hasVpDrawings || needsVisible) && !vpMod) {
      let alive = true;
      void loadVolumeProfileChunk().then((m) => {
        if (alive) setVpMod(m);
      });
      return () => {
        alive = false;
      };
    }
  }, [volumeProfileMode, hasVpDrawings, vpMod, props.indicators]);

  useEffect(() => {
    if (!ctx && !drawEngine) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (ctx) { onCloseCtx(); return; }
      drawEngine?.handleDrawEscapeKey(refs, ui, drawingMode, isZoom);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ctx, onCloseCtx, drawEngine, refs, ui, drawingMode, isZoom]);

  useEffect(() => {
    const c = refs.chartRef.current;
    const s = refs.mainRef.current;
    const pend = refs.pendingRef.current;
    if (c && s && pend && drawEngine) {
      ui.setDraftScreen((prev) =>
        drawEngine.reprojectDraftScreen(c, s, pend, prev, refs.displayBarsRef.current),
      );
    }
  }, [viewTick, refs, drawEngine, ui]);

  const visibleVpIndicator = props.indicators.some(
    (ind) => ind.name === "Volume Profile Visible Range" && ind.visible !== false,
  );
  const vpBins: ProfileBin[] =
    volumeProfileMode === "visible" && vpMod
      ? vpMod.computeVisibleVolumeProfileBins(chart, displayBars)
      : volumeProfileMode !== "off" && vpMod
      ? vpMod.computeMenuVolumeProfileBins(
          volumeProfileMode,
          volumeProfileMode === "session" ? props.bars : displayBars,
          vpFromTime,
          vpToTime,
          vpAnchorTime,
          props.symbol,
        )
      : [];

  const overlayDrawings =
    props.hideDrawings || !chart || !visibleDrawings.length
      ? []
      : drawEngine
        ? drawEngine.decimateDrawingsForViewport(
            visibleDrawings,
            displayBars,
            chart.timeScale().getVisibleLogicalRange(),
            hostWidth,
            props.selectedDrawingId,
          )
        : visibleDrawings;

  const selectedVpFixed = props.drawings.find(
    (d) => d.id === props.selectedDrawingId && d.kind === "vpFixed",
  );
  const bucketPaneBins: ProfileBin[] =
    selectedVpFixed && vpMod ? vpMod.computeDrawingProfileBins(selectedVpFixed, displayBars) : [];

  const resetView = () =>
    applyDefaultViewportToChart(refs.chartRef.current, refs.barsRef.current.length);
  const ctxPoint = ctx ? clampContextMenuPoint(ctx.x, ctx.y) : null;
  const ctxItems =
    ctx && drawEngine ? drawEngine.buildChartContextMenuItems(props, resetView) : [];

  const selectVolumeProfileMode = (mode: VolumeProfileMode) => {
    const r = captureVisibleVpRange(chart, displayBars);
    if (mode === "fixed" && r) {
      setVpFromTime(r.from);
      setVpToTime(r.to);
    } else if (mode === "anchored" && r) {
      setVpAnchorTime(r.from);
    }
    setVolumeProfileMode(mode);
    bumpViewTick();
  };

  return (
    <>
      {sessionBreaks && (
        <Suspense fallback={null}>
          <LazySessionGapBands
            chart={chart}
            series={series}
            sourceBars={props.bars}
            displayBars={displayBars}
            interval={props.interval}
            enabled={sessionBreaks}
            version={viewTick}
          />
        </Suspense>
      )}

      {!props.chartOnly && (
        <LazyTimeRangeBar
          active={range}
          onPick={(key) => {
            setRange(key);
            if (applyOverlayTimeRange(refs.chartRef.current, refs.barsRef.current, key)) {
              cancelAnimationFrame(rangeRafRef.current);
              rangeRafRef.current = requestAnimationFrame(bumpViewTick);
            }
          }}
        />
      )}

      {props.replay?.enabled && (
        <Suspense fallback={null}>
          <LazyReplayScrubber
            enabled
            cursor={props.replay.cursor}
            barCount={props.replay.barCount}
            onScrub={(i) => props.replay?.onScrub(i)}
          />
        </Suspense>
      )}

      {!props.chartOnly && <LazyPriceScaleDock
        logScale={props.logScale}
        pctScale={props.pctScale}
        invertScale={props.invertScale}
        autoScale={props.autoScale}
        crosshair={crosshair}
        lastPriceLine={lastPriceLine}
        sessionBreaks={sessionBreaks}
        sessionVolumeProfile={volumeProfileMode === "session"}
        volumeProfileMode={volumeProfileMode}
        onLogScale={(v) => props.onLogScale?.(v)}
        onPctScale={(v) => props.onPctScale?.(v)}
        onInvertScale={(v) => props.onInvertScale?.(v)}
        onAutoScale={(v) => props.onAutoScale?.(v)}
        onCrosshair={setCrosshair}
        onLastPriceLine={setLastPriceLine}
        onSessionBreaks={setSessionBreaks}
        onSessionVolumeProfile={(on) => selectVolumeProfileMode(on ? "session" : "off")}
        onVolumeProfileMode={selectVolumeProfileMode}
        onExportProfileBins={() => {
          if (volumeProfileMode === "visible") {
            void loadVolumeProfileChunk().then((m) =>
              m.exportVisibleVolumeProfileBins(
                props.symbol,
                refs.chartRef.current,
                refs.displayBarsRef.current,
              ),
            );
            return;
          }
          void loadVolumeProfileChunk().then((m) =>
            m.exportMenuVolumeProfileBins(

              props.symbol,
              volumeProfileMode,
              volumeProfileMode === "session" ? props.bars : displayBars,
              vpFromTime,
              vpToTime,
              vpAnchorTime,
            ),
          );
        }}
        onReset={() => {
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
        }}
      />}

      {volumeProfileMode !== "off" && vpBins.length > 0 && (
        <Suspense fallback={null}>
          <LazyVolumeProfileHistogramOverlay
            chart={chart}
            series={series}
            bins={vpBins}
            enabled
            version={viewTick}
            anchorRightX={resolveVpRightX(chart, volumeProfileMode, vpFromTime, vpToTime)}
            className={volumeProfileMode === "visible" ? "session-vp visible-vp" : "session-vp"}
          />
        </Suspense>
      )}

      {visibleVpIndicator && volumeProfileMode !== "visible" && vpMod && (
        <Suspense fallback={null}>
          <LazyVolumeProfileHistogramOverlay
            chart={chart}
            series={series}
            bins={vpMod.computeVisibleVolumeProfileBins(chart, displayBars)}
            enabled
            version={viewTick}
            className="session-vp visible-vp"
          />
        </Suspense>
      )}

      {hasVpDrawings && (
        <Suspense fallback={null}>
          <LazyVolumeProfileDrawingOverlays
            chart={chart}
            series={series}
            drawings={visibleDrawings}
            bars={displayBars}
            version={viewTick}
          />
        </Suspense>
      )}

      {bucketPaneBins.length > 0 && (
        <Suspense fallback={null}>
          <LazyVolumeProfileBucketPane bins={bucketPaneBins} visible />
        </Suspense>
      )}

      <LazyDrawingLayer
        chart={chart}
        series={series}
        bars={displayBars}
        drawings={overlayDrawings}
        draft={draftScreen}
        selectedId={props.selectedDrawingId ?? null}
        lockDrawings={props.lockDrawings}
        placing={placing}
        version={viewTick + overlayDrawings.length}
        onSelect={(id) => props.onSelectDrawing?.(id)}
        onStartMove={(id, client) => {
          const pos = { x: client.x, y: client.y };
          if (drawEngine) drawEngine.beginMoveDrawingOnChart(refs, id, pos);
          else void ensureDrawEngine().then((m) => { if (refs.mountedRef.current) m.beginMoveDrawingOnChart(refs, id, pos); });
        }}
        onContextMenu={onContextMenu}
      />

      {ctxPoint && (
        <LazyContextMenu
          x={ctxPoint.x}
          y={ctxPoint.y}
          items={ctxItems}
          onClose={onCloseCtx}
        />
      )}
    </>
  );
}
