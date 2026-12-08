import { LineSeries, type IChartApi } from "lightweight-charts";
import { anchoredVwap, vwap } from "../lib/indicators";
import type { Bar } from "../data/ohlc";
import type { ActiveIndicator } from "./types";
import type { ExtraSeries } from "./rebuildSeries";

/** Overlay VWAP / Anchored VWAP when the active indicator name matches. */
export function attachVwapSeries(
  chart: IChartApi,
  bars: Bar[],
  ind: ActiveIndicator,
  extras: ExtraSeries[],
): boolean {
  const name = ind.name;
  const isSession = /^vwap$/i.test(name);
  const isAnchored = /anchored\s*vwap/i.test(name);
  if (!isSession && !isAnchored) return false;

  const anchorBar = isSession ? 0 : Math.max(0, (ind.period ?? 1) - 1);
  const data = isSession ? vwap(bars) : anchoredVwap(bars, anchorBar);
  if (!data.length) return true;

  const line = chart.addSeries(LineSeries, {
    color: "#2962ff",
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: true,
    crosshairMarkerVisible: false,
    title: name,
  });
  line.setData(data);
  extras.push(line);
  return true;
}