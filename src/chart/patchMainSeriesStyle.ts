import { LineType, type IChartApi, type ISeriesApi } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import type { ChartStyleId } from "../data/markets";
import {
  candlestickSeriesOptions,
  mainSeriesKind,
  prepareMainBars,
  type MainSeriesKind,
} from "./chartStyleSeries";
import type { MainSeries } from "./rebuildSeries";
import { isCustomChartStyle } from "./priceBasedCharts.ts";

function closeLineData(bars: Bar[]) {
  return bars.map((b) => ({ time: b.time, value: b.close }));
}

/** Update main series in place when style family unchanged (skip indicator teardown). */
export function patchMainSeriesStyle(
  _chart: IChartApi,
  series: MainSeries,
  bars: Bar[],
  prevStyle: ChartStyleId,
  nextStyle: ChartStyleId,
): MainSeries | null {
  const prevKind = mainSeriesKind(prevStyle);
  const nextKind = mainSeriesKind(nextStyle);
  if (prevKind !== nextKind) return null;
  if (isCustomChartStyle(nextStyle)) {
    // Recreate custom series so the renderer and its cached transformation stay consistent.
    return null;
  }

  const prepared = prepareMainBars(bars, nextStyle);
  const kind = nextKind as MainSeriesKind;
  const up = "#089981";
  const dn = "#f23645";

  if (kind === "bar") {
    (series as ISeriesApi<"Bar">).applyOptions({
      upColor: up,
      downColor: dn,
      thinBars: nextStyle === "hlc",
      openVisible: nextStyle !== "hlc",
    });
    series.setData(prepared);
    return series;
  }

  if (kind === "line") {
    (series as ISeriesApi<"Line">).applyOptions({
      lineType: nextStyle === "step" ? LineType.WithSteps : LineType.Simple,
      pointMarkersVisible: nextStyle === "lineMarkers",
    });
    series.setData(closeLineData(prepared));
    return series;
  }

  if (kind === "area") {
    series.setData(closeLineData(prepared));
    return series;
  }

  if (kind === "baseline") {
    const base = prepared[Math.floor(prepared.length * 0.72)]?.close ?? prepared[0]?.close;
    if (base != null) {
      (series as ISeriesApi<"Baseline">).applyOptions({
        baseValue: { type: "price", price: base },
      });
    }
    series.setData(closeLineData(prepared));
    return series;
  }

  (series as ISeriesApi<"Candlestick">).applyOptions(candlestickSeriesOptions(nextStyle));
  series.setData(prepared);
  return series;
}