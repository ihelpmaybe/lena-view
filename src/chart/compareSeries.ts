import { PriceScaleMode, type IChartApi, type UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";

export type CompareLinePoint = { time: UTCTimestamp; value: number };

/**
 * Overlay line data for a compare symbol: % change from the first close of that leg,
 * times aligned to the main series index (TradingView compare scale).
 */
export function comparePercentLineData(mainBars: Bar[], compareBars: Bar[]): CompareLinePoint[] {
  if (!compareBars.length) return [];
  const base = compareBars[0].close || 1;
  return compareBars.map((b, i) => ({
    time: (mainBars[i]?.time ?? b.time) as UTCTimestamp,
    value: (b.close / base - 1) * 100,
  }));
}

/** Trim compare legs to the main bar count (tail-aligned). */
export function alignCompareBarsToMain(mainCount: number, legs: Bar[][]): Bar[][] {
  if (mainCount <= 0) return [];
  return legs.map((leg) => (leg.length > mainCount ? leg.slice(-mainCount) : leg));
}

/** Compare overlay values are always % — tie hidden scale mode to main % toggle. */
export function applyComparePriceScale(
  chart: IChartApi,
  opts: {
    pctScale: boolean;
    hasCompare: boolean;
    invertScale?: boolean;
    autoScale?: boolean;
    /** Show compare % scale on the left (dual-axis overlay). */
    dualAxis?: boolean;
  },
): void {
  if (!opts.hasCompare) return;
  const dualAxis = opts.dualAxis ?? false;
  chart.priceScale("compare").applyOptions({
    mode: opts.pctScale ? PriceScaleMode.Percentage : PriceScaleMode.Normal,
    visible: dualAxis,
    invertScale: opts.invertScale ?? false,
    autoScale: opts.autoScale ?? true,
    borderVisible: dualAxis,
    scaleMargins: dualAxis ? { top: 0.05, bottom: 0.08 } : undefined,
  });
}