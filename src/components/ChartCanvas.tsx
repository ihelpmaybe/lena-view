import { useMemo } from "react";
import { LenaChart } from "../chart";
import { generateBars, intervalToSeconds, seriesSeed } from "../data/ohlc";
import type { DeskState } from "../hooks/useDeskState";
import { useSeriesBars } from "../hooks/useSeriesBars";

type Props = { desk: DeskState };

/** Desk adapter — builds series + wires LenaChart to desk state. */
export function ChartCanvas({ desk }: Props) {
  const bars = useSeriesBars(desk);

  const compareBars = useMemo(
    () =>
      desk.compare.map((sym) => {
        const item = desk.watchlist.find((w) => w.symbol === sym);
        const step = intervalToSeconds(desk.interval);
        const salt = seriesSeed(sym, desk.interval, item?.last ?? 1);
        return generateBars(item?.last ?? desk.symbol.last * 0.3, bars.length, step, salt);
      }),
    [desk.compare, desk.watchlist, desk.symbol.last, desk.interval, bars.length],
  );

  return (
    <LenaChart
      bars={bars}
      symbol={desk.symbol.symbol}
      interval={desk.interval}
      chartStyle={desk.chartStyle}
      indicators={desk.indicators}
      compareBars={compareBars}
      logScale={desk.logScale}
      pctScale={desk.pctScale}
      invertScale={desk.invertScale}
      autoScale={desk.autoScale}
      tool={desk.tool}
      drawings={desk.drawings}
      hideDrawings={desk.hideDrawings}
      lockDrawings={desk.lockDrawings}
      stayInDrawing={desk.stayInDrawing}
      magnet={desk.magnet}
      selectedDrawingId={desk.selectedDrawing}
      live={desk.live}
      ohlc={desk.ohlc}
      onOhlc={desk.setOhlc}
      onAddDrawing={desk.addDrawing}
      onSelectDrawing={desk.setSelectedDrawing}
      onRemoveDrawing={desk.removeDrawing}
      onClearDrawings={desk.clearDrawings}
      onToolChange={desk.setTool}
      onLogScale={desk.setLogScale}
      onPctScale={desk.setPctScale}
      onInvertScale={desk.setInvertScale}
      onAutoScale={desk.setAutoScale}
      onRemoveIndicator={desk.removeIndicator}
      onToggleIndicatorVisible={desk.toggleIndicatorVisible}
      onUpdateIndicator={desk.updateIndicator}
    />
  );
}
