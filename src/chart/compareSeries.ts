import { PriceScaleMode, type IChartApi, type UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";

export type CompareLinePoint = { time: UTCTimestamp; value: number };

/**
 * Overlay line data for a compare symbol: % change from the first finite non-zero close
 * of that leg, tail-aligned to the main series index (TradingView compare scale).
 */
export function comparePercentLineData(mainBars: Bar[], compareBars: Bar[]): CompareLinePoint[] {
  if (!compareBars.length) return [];
  const aligned =
    mainBars.length > 0 && compareBars.length > mainBars.length
      ? compareBars.slice(-mainBars.length)
      : compareBars;
  const timeOffset = mainBars.length > aligned.length ? mainBars.length - aligned.length : 0;

  let base: number | null = null;
  for (let i = 0; i < aligned.length; i++) {
    const c = aligned[i]?.close;
    if (typeof c === "number" && Number.isFinite(c) && c !== 0) {
      base = c;
      break;
    }
  }
  if (base == null) return [];

  const out: CompareLinePoint[] = [];
  for (let i = 0; i < aligned.length; i++) {
    const b = aligned[i];
    if (!b || !Number.isFinite(b.close)) continue;
    const value = (b.close / base - 1) * 100;
    if (!Number.isFinite(value)) continue;
    out.push({
      time: (mainBars[timeOffset + i]?.time ?? b.time) as UTCTimestamp,
      value,
    });
  }
  return out;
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
  try {
    chart.priceScale("compare").applyOptions({
      mode: opts.pctScale ? PriceScaleMode.Percentage : PriceScaleMode.Normal,
      visible: dualAxis,
      invertScale: opts.invertScale ?? false,
      autoScale: opts.autoScale ?? true,
      borderVisible: dualAxis,
      scaleMargins: dualAxis ? { top: 0.05, bottom: 0.08 } : undefined,
    });
  } catch {
    /* compare price scale not yet created */
  }
}
