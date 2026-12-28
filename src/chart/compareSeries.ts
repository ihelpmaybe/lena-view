import { PriceScaleMode, type IChartApi, type UTCTimestamp } from "./canvasChart.ts";
import type { Bar } from "../data/ohlc";

export type CompareLinePoint = { time: UTCTimestamp; value: number };

/**
 * Overlay line data for a compare symbol: % change from the first finite non-zero close
 * of that leg, tail-aligned to the main series index (percentage comparison scale).
 */
export function comparePercentLineData(
  mainBars: readonly Bar[],
  compareBars: readonly Bar[],
): CompareLinePoint[] {
  if (!compareBars.length) return [];
  const sorted = compareBars
    .filter((b) => b && Number.isFinite(Number(b.time)) && Number.isFinite(b.close))
    .slice()
    .sort((a, b) => Number(a.time) - Number(b.time));
  if (!sorted.length) return [];

  const aligned: { time: UTCTimestamp; close: number }[] = [];
  if (!mainBars.length) {
    for (const b of sorted) aligned.push({ time: b.time as UTCTimestamp, close: b.close });
  } else {
    let j = 0;
    let current: Bar | undefined;
    const lastCompare = Number(sorted[sorted.length - 1]!.time);
    for (let i = 0; i < mainBars.length; i++) {
      const main = mainBars[i]!;
      const t = Number(main.time);
      if (!Number.isFinite(t)) continue;
      while (j < sorted.length && Number(sorted[j]!.time) <= t) current = sorted[j++];
      const interval = i > 0
        ? t - Number(mainBars[i - 1]!.time)
        : mainBars.length > 1 ? Number(mainBars[1]!.time) - t : 0;
      if (current && (t <= lastCompare || t - lastCompare < interval)) {
        aligned.push({ time: main.time as UTCTimestamp, close: current.close });
      }
    }
  }

  const base = aligned.find((b) => b.close !== 0)?.close;
  if (base == null) return [];
  const out: CompareLinePoint[] = [];
  for (const b of aligned) {
    const value = (b.close / base - 1) * 100;
    if (!Number.isFinite(value)) continue;
    const point = { time: b.time, value };
    if (out.length && out[out.length - 1]!.time === b.time) out[out.length - 1] = point;
    else out.push(point);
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
