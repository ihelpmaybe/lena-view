import { useCallback, useEffect, useMemo, useState } from "react";
import { LenaChart } from "../chart";
import type { WatchItem } from "../data/markets";
import { DEFAULT_REPLAY } from "../hooks/deskTypes";
import type { DeskState } from "../hooks/useDeskState";
import { useCompareBars } from "../hooks/useCompareBars";
import { useReplayDisplayBars } from "../hooks/useReplayDisplayBars";
import { useReplayPlayback } from "../hooks/useReplayPlayback";
import { useAlertEvaluation } from "../hooks/useAlertEvaluation";
import { useSymbolBarsState } from "../hooks/useSeriesBars";
import { useTweetChartBars } from "../hooks/useTweetChartBars";
import type { Drawing } from "../chart/types";
import type { DeskPaneId } from "../lib/deskCrosshairLink";
import { sessionColorTokens } from "../lib/sessionColors";
import { aggregateBarsToInterval, higherIntervalFor } from "../lib/mtfOverlay";
import { MtfGhostOverlay } from "./MtfGhostOverlay";
import { PriceLineAlertDrag } from "./PriceLineAlertDrag";

type Props = {
  desk: DeskState;
  symbolOverride?: WatchItem;
  paneId?: DeskPaneId;
  /** Primary chart pane: compare overlays + drawing tools + replay. */
  primary?: boolean;
};

const INACTIVE_REPLAY = { ...DEFAULT_REPLAY, enabled: false, playing: false };
const NOOP = () => {};
const NOOP_REPLACE = (_: Drawing[]) => {};

function IndicatorLoadError() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const onError = (event: Event) => {
      setError(String((event as CustomEvent<string>).detail || "Unknown error"));
    };
    window.addEventListener("lena-indicator-error", onError);
    return () => window.removeEventListener("lena-indicator-error", onError);
  }, []);
  if (!error) return null;
  return (
    <div className="chart-feed-error" role="alert">
      <span>Could not load indicators: {error}</span>
      <button type="button" className="hdr-btn" onClick={() => setError(null)}>Dismiss</button>
    </div>
  );
}

/** Desk adapter — builds series + wires LenaChart to desk state. */
export function ChartCanvas({ desk, symbolOverride, paneId = "main", primary = true }: Props) {
  const isPrimary = primary && paneId === "main";
  const chartSymbol = symbolOverride ?? desk.symbol;
  const { bars: sourceBars, error: feedError, retry: retryFeed } =
    useSymbolBarsState(chartSymbol, desk.interval, desk.barFeed, desk.live && !desk.replay?.enabled);
  const fullBars = useTweetChartBars(sourceBars, desk, isPrimary);
  const effectiveReplay = isPrimary ? desk.replay : INACTIVE_REPLAY;
  const bars = useReplayDisplayBars(fullBars, effectiveReplay);
  const compareBars = useCompareBars(desk, isPrimary ? bars.length : 0);

  const { setReplayBarCount, setReplay, patchReplay, enableReplay, pushAlertLog } = desk;

  useEffect(() => {
    if (!isPrimary) return;
    setReplayBarCount(fullBars.length);
    setReplay((r) => {
      if (fullBars.length === 0) {
        // Preserve the restored replay position while the series is loading.
        return r.playing ? { ...r, playing: false } : r;
      }
      if (r.cursor >= fullBars.length) {
        return { ...r, cursor: fullBars.length - 1 };
      }
      return r;
    });
  }, [fullBars.length, isPrimary, setReplay, setReplayBarCount]);

  const onReplayTick = useCallback(
    (delta: number) => {
      setReplay((r) => {
        if (!fullBars.length) return { ...r, playing: false };
        const next = Math.min(fullBars.length - 1, Math.max(0, r.cursor + delta));
        const reachedEnd = next >= fullBars.length - 1;
        return { ...r, enabled: true, cursor: next, playing: reachedEnd ? false : r.playing };
      });
    },
    [fullBars.length, setReplay],
  );

  const onReplayEnd = useCallback(() => {
    patchReplay({ playing: false });
  }, [patchReplay]);

  useReplayPlayback(effectiveReplay, fullBars.length, onReplayTick, onReplayEnd);

  const onAlertTriggered = useCallback(
    (a: { id: string; symbol: string; title: string; line: string }) => {
      pushAlertLog({
        alertId: a.id,
        symbol: a.symbol,
        title: a.title,
        line: a.line,
      });
    },
    [pushAlertLog],
  );

  useAlertEvaluation({
    symbol: chartSymbol.symbol,
    bars,
    alerts: desk.alerts,
    drawings: desk.drawings,
    setAlerts: desk.setAlerts,
    live: isPrimary
      ? desk.live || (desk.replay.enabled && desk.replay.hideFuture)
      : desk.live,
    onTriggered: isPrimary ? onAlertTriggered : undefined,
  });

  const chartLive = desk.live && !(desk.replay.enabled && desk.replay.hideFuture);

  const onReplayScrub = useCallback(
    (index: number) => {
      enableReplay();
      patchReplay({ cursor: index, playing: false, enabled: true });
    },
    [enableReplay, patchReplay],
  );

  const linkCrosshair = desk.chartLayout === "dual" || desk.chartLayout === "quad";
  const sessionTint = sessionColorTokens(desk.session);
  const higherTf = higherIntervalFor(desk.interval);
  const mtfBars = useMemo(() => {
    if (!isPrimary || !desk.mtfOverlay || !higherTf || !bars.length) return [];
    return aggregateBarsToInterval(bars, higherTf);
  }, [bars, desk.mtfOverlay, higherTf, isPrimary]);

  const barBounds = useMemo(() => {
    let hi = Number.NEGATIVE_INFINITY;
    let lo = Number.POSITIVE_INFINITY;
    for (const b of bars) {
      if (Number.isFinite(b.high) && b.high > hi) hi = b.high;
      if (Number.isFinite(b.low) && b.low < lo) lo = b.low;
    }
    return { hi, lo };
  }, [bars]);

  const priceHi = Number.isFinite(barBounds.hi) ? barBounds.hi : desk.ohlc.h;
  const priceLo = Number.isFinite(barBounds.lo) ? barBounds.lo : desk.ohlc.l;

  return (
    <div
      className="chart-canvas-shell"
      style={isPrimary ? { background: sessionTint.backdrop } : undefined}
    >
      {isPrimary && desk.mtfOverlay && higherTf && (
        <MtfGhostOverlay bars={mtfBars} baseCount={bars.length} higherLabel={higherTf} />
      )}
      {isPrimary && (
        <span className="session-chip" style={{ background: sessionTint.chipBg, color: sessionTint.chipFg }}>
          {sessionTint.label}
        </span>
      )}
      {isPrimary && Number.isFinite(priceHi) && Number.isFinite(priceLo) && priceHi > priceLo && (
        <PriceLineAlertDrag desk={desk} priceHigh={priceHi} priceLow={priceLo} />
      )}
      {fullBars.length > sourceBars.length && (
        <div className="tweet-demo-data-note" role="status">
          Demo candles added for tweets outside the original data range
        </div>
      )}
      {feedError && (
        <div className="chart-feed-error" role="alert">
          <span>Could not load price data for {chartSymbol.symbol}: {feedError}</span>
          <button type="button" className="hdr-btn" onClick={retryFeed}>Retry</button>
        </div>
      )}
      <IndicatorLoadError />
      <LenaChart
        persistViewport={desk.csvLabel ? `${paneId}:csv:${desk.csvLabel}` : paneId}
        bars={bars}
        symbol={chartSymbol.symbol}
        paneId={paneId}
        linkedCrosshair={linkCrosshair ? desk.linkedCrosshair : null}
        onPublishLinkedCrosshair={linkCrosshair ? desk.publishLinkedCrosshair : undefined}
        interval={desk.interval}
        chartStyle={desk.chartStyle}
        indicators={desk.indicators}
        compareBars={isPrimary ? compareBars : []}
        compareSymbols={isPrimary ? desk.compare : []}
        compareDualAxis={isPrimary ? desk.compareDualAxis : false}
        chartTimeZone={desk.chartTimeZone}
        logScale={desk.logScale}
        pctScale={desk.pctScale}
        invertScale={desk.invertScale}
        autoScale={desk.autoScale}
        tool={isPrimary ? desk.tool : "cursor"}
        drawings={isPrimary ? desk.drawings : []}
        hideDrawings={desk.hideDrawings}
        lockDrawings={isPrimary ? desk.lockDrawings : true}
        stayInDrawing={desk.stayInDrawing}
        magnet={desk.magnet}
        placementColor={desk.placementColor}
        selectedDrawingId={isPrimary ? desk.selectedDrawing : null}
        live={isPrimary ? chartLive : desk.live}
        ohlc={isPrimary ? desk.ohlc : undefined}
        onOhlc={isPrimary ? desk.setOhlc : undefined}
        onAddDrawing={isPrimary ? desk.addDrawing : NOOP}
        onReplaceDrawings={isPrimary ? desk.replaceDrawings : NOOP_REPLACE}
        onSelectDrawing={isPrimary ? desk.setSelectedDrawing : NOOP}
        onRemoveDrawing={isPrimary ? desk.removeDrawing : NOOP}
        onClearDrawings={isPrimary ? desk.clearDrawings : NOOP}
        onToolChange={isPrimary ? desk.setTool : NOOP}
        onLogScale={desk.setLogScale}
        onPctScale={desk.setPctScale}
        onInvertScale={desk.setInvertScale}
        onAutoScale={desk.setAutoScale}
        onRemoveIndicator={desk.removeIndicator}
        onToggleIndicatorVisible={desk.toggleIndicatorVisible}
        onUpdateIndicator={desk.updateIndicator}
        onReorderIndicators={isPrimary ? desk.reorderIndicators : undefined}
        onRemoveCompareSymbol={isPrimary ? desk.removeCompareSymbol : undefined}
        onReorderCompareSymbols={isPrimary ? desk.reorderCompareSymbols : undefined}
        replay={
          isPrimary
            ? {
                enabled: desk.replay.enabled,
                hideFuture: desk.replay.hideFuture,
                cursor: desk.replay.cursor,
                barCount: fullBars.length,
                onScrub: onReplayScrub,
              }
            : undefined
        }
      />
    </div>
  );
}
