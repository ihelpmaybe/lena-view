import type { IChartApi } from "lightweight-charts";
import type { Bar } from "../data/ohlc";

export function applyDefaultViewportToChart(chart: IChartApi | null, barCount: number): void {
  if (!chart || barCount < 1) return;
  try {
    if (barCount === 1) {
      chart.timeScale().fitContent();
      return;
    }
    const visible = Math.min(barCount, Math.max(40, Math.floor(barCount * 0.18)));
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, barCount - visible),
      to: barCount + 2,
    });
  } catch {
    /* chart not ready or disposed */
  }
}

const TIME_RANGE_BAR_COUNTS: Record<string, number> = {
  "1D": 24,
  "5D": 120,
  "1M": 180,
  "3M": 360,
  "6M": 420,
  YTD: 200,
  "1Y": 280,
  "5Y": 500,
};

export function applyTimeRangeToChart(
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
    const n = Math.max(1, Math.min(bars.length, TIME_RANGE_BAR_COUNTS[key] ?? 100));
    ts.setVisibleLogicalRange({
      from: Math.max(0, bars.length - n),
      to: bars.length + 2,
    });
    return true;
  } catch {
    return false;
  }
}
