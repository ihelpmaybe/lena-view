import { useCallback, useEffect, useMemo } from "react";
import { LenaChart } from "../chart";
import type { WatchItem } from "../data/markets";
import type { DeskState } from "../hooks/useDeskState";
import { useCompareBars } from "../hooks/useCompareBars";
import { useReplayDisplayBars } from "../hooks/useReplayDisplayBars";
import { useReplayPlayback } from "../hooks/useReplayPlayback";
import { useAlertEvaluation } from "../hooks/useAlertEvaluation";
import { useSymbolBars } from "../hooks/useSeriesBars";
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

/** Desk adapter — builds series + wires LenaChart to desk state. */
export function ChartCanvas({ desk, symbolOverride, paneId = "main", primary = true }: Props) {
  const isPrimary = primary && paneId === "main";
  const chartSymbol = symbolOverride ?? desk.symbol;
  const fullBars = useSymbolBars(chartSymbol, desk.interval, desk.barFeed);
  const bars = useReplayDisplayBars(fullBars, isPrimary ? desk.replay : { ...desk.replay, enabled: false });
  const compareBars = useCompareBars(desk, isPrimary ? bars.length : 0);

  useEffect(() => {
    if (!isPrimary) return;
    desk.setReplayBarCount(fullBars.length);
    if (fullBars.length && desk.replay.cursor >= fullBars.length) {
      desk.patchReplay({ cursor: fullBars.length - 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullBars.length, isPrimary]);

  const onReplayEnd = useCallback(() => {
    desk.patchReplay({ playing: false });
  }, [desk]);

  useReplayPlayback(
    desk.replay,
    fullBars.length,
    desk.replayStep,
    onReplayEnd,
  );

  useAlertEvaluation({
    symbol: chartSymbol.symbol,
    bars,
    alerts: desk.alerts,
    setAlerts: desk.setAlerts,
    live: desk.live || (desk.replay.enabled && desk.replay.hideFuture),
    onTriggered: isPrimary
      ? (a) =>
          desk.pushAlertLog({
            alertId: a.id,
            symbol: a.symbol,
            title: a.title,
            line: a.line,
          })
      : undefined,
  });

  const chartLive = desk.live && !(desk.replay.enabled && desk.replay.hideFuture);
  const noop = () => {};
  const noopReplace = (_: Drawing[]) => {};

  const onReplayScrub = useCallback(
    (index: number) => {
      desk.enableReplay();
      desk.patchReplay({ cursor: index, playing: false, enabled: true });
    },
    [desk],
  );

  const linkCrosshair = desk.chartLayout === "dual" || desk.chartLayout === "quad";
  const sessionTint = sessionColorTokens(desk.session);
  const higherTf = higherIntervalFor(desk.interval);
  const mtfBars = useMemo(() => {
    if (!isPrimary || !desk.mtfOverlay || !higherTf || !fullBars.length) return [];
    return aggregateBarsToInterval(fullBars, higherTf);
  }, [desk.mtfOverlay, fullBars, higherTf, isPrimary]);

  const priceHi = desk.ohlc.h || fullBars.reduce((m, b) => Math.max(m, b.high), 0);
  const priceLo = desk.ohlc.l || fullBars.reduce((m, b) => Math.min(m, b.low), Number.POSITIVE_INFINITY);

  return (
    <div
      className="chart-canvas-shell"
      style={isPrimary ? { background: sessionTint.backdrop } : undefined}
    >
      {isPrimary && desk.mtfOverlay && higherTf && (
        <MtfGhostOverlay bars={mtfBars} baseCount={fullBars.length} higherLabel={higherTf} />
      )}
      {isPrimary && (
        <span className="session-chip" style={{ background: sessionTint.chipBg, color: sessionTint.chipFg }}>
          {sessionTint.label}
        </span>
      )}
      {isPrimary && Number.isFinite(priceHi) && Number.isFinite(priceLo) && priceHi > priceLo && (
        <PriceLineAlertDrag desk={desk} priceHigh={priceHi} priceLow={priceLo} />
      )}
    <LenaChart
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
      onAddDrawing={isPrimary ? desk.addDrawing : noop}
      onReplaceDrawings={isPrimary ? desk.replaceDrawings : noopReplace}
      onSelectDrawing={isPrimary ? desk.setSelectedDrawing : noop}
      onRemoveDrawing={isPrimary ? desk.removeDrawing : noop}
      onClearDrawings={isPrimary ? desk.clearDrawings : noop}
      onToolChange={isPrimary ? desk.setTool : noop}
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