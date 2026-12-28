import {
  AreaSeries,
  BarSeries,
  BaselineSeries,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  LineType,
  type IChartApi,
  type ISeriesApi,
} from "./canvasChart";
import type { Bar } from "../data/ohlc";
import type { ChartStyleId } from "../data/markets";
import { candlestickSeriesOptions, mainSeriesKind } from "./chartStyleSeries";
import { isCustomChartStyle } from "./priceBasedCharts.ts";
import { sanitizeSeriesPoints } from "./rebuildSeriesSanitize";

export type MainSeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;
export type ExtraSeries = ISeriesApi<"Line" | "Histogram" | "Area">;

export type SeriesBundle = {
  main: MainSeries;
  vol: ISeriesApi<"Histogram"> | null;
  extras: ExtraSeries[];
};

const UP_COLOR = "#089981";
const DOWN_COLOR = "#f23645";

export function killSeries(
  chart: IChartApi,
  s: MainSeries | ExtraSeries | ISeriesApi<"Histogram"> | null,
) {
  if (!s) return;
  try {
    chart.removeSeries(s);
  } catch {
    /* already gone */
  }
}

/** Remove main/vol/indicator series from the chart (symbol change / empty feed). */
export function disposeSeriesBundle(chart: IChartApi, bundle: Partial<SeriesBundle>) {
  killSeries(chart, bundle.main ?? null);
  killSeries(chart, bundle.vol ?? null);
  for (const s of bundle.extras ?? []) killSeries(chart, s);
}

/** Create and populate the primary price series for the selected chart style. */
export function createMainSeries(
  chart: IChartApi,
  bars: Bar[],
  style: ChartStyleId,
): MainSeries {
  void mainSeriesKind(style);

  if (isCustomChartStyle(style)) {
    const series = chart.addSeries(CandlestickSeries, {
      ...candlestickSeriesOptions(style),
      displayStyle: style,
      wickVisible: false,
    });
    series.setData(bars);
    return series;
  }

  if (style === "bars" || style === "hlc") {
    const series = chart.addSeries(BarSeries, {
      upColor: UP_COLOR,
      downColor: DOWN_COLOR,
      thinBars: style === "hlc",
      openVisible: style !== "hlc",
    });
    series.setData(bars);
    return series;
  }

  if (style === "line" || style === "lineMarkers" || style === "step") {
    const series = chart.addSeries(LineSeries, {
      color: "#7c4dff",
      lineWidth: 2,
      lineType: style === "step" ? LineType.WithSteps : LineType.Simple,
      pointMarkersVisible: style === "lineMarkers",
    });
    series.setData(
      sanitizeSeriesPoints(bars.map((b) => ({ time: b.time, value: b.close }))),
    );
    return series;
  }

  if (style === "area") {
    const series = chart.addSeries(AreaSeries, {
      lineColor: "#7c4dff",
      topColor: "rgba(124,77,255,0.32)",
      bottomColor: "rgba(124,77,255,0.02)",
      lineWidth: 2,
    });
    series.setData(
      sanitizeSeriesPoints(bars.map((b) => ({ time: b.time, value: b.close }))),
    );
    return series;
  }

  if (style === "baseline") {
    const base =
      bars[Math.floor(bars.length * 0.72)]?.close ??
      bars[0]?.close ??
      0;
    const series = chart.addSeries(BaselineSeries, {
      baseValue: { type: "price", price: Number.isFinite(base) ? base : 0 },
      topLineColor: UP_COLOR,
      topFillColor1: "rgba(8,153,129,0.28)",
      topFillColor2: "rgba(8,153,129,0.02)",
      bottomLineColor: DOWN_COLOR,
      bottomFillColor1: "rgba(242,54,69,0.02)",
      bottomFillColor2: "rgba(242,54,69,0.28)",
      lineWidth: 2,
    });
    series.setData(
      sanitizeSeriesPoints(bars.map((b) => ({ time: b.time, value: b.close }))),
    );
    return series;
  }

  const series = chart.addSeries(CandlestickSeries, candlestickSeriesOptions(style));
  series.setData(bars);
  return series;
}

/** Attach the dedicated volume histogram series on the volume pane. */
export function attachVolumeSeries(
  chart: IChartApi,
  bars: Bar[],
  volPaneIndex: number,
): ISeriesApi<"Histogram"> {
  const vol = chart.addSeries(
    HistogramSeries,
    {
      priceFormat: { type: "volume" },
      priceLineVisible: false,
      lastValueVisible: false,
    },
    volPaneIndex,
  );
  chart.priceScale("right", volPaneIndex).applyOptions({
    scaleMargins: { top: 0.06, bottom: 0 },
  });
  vol.setData(
    sanitizeSeriesPoints(
      bars.map((b) => ({
        time: b.time,
        value: b.volume,
        color: b.close >= b.open ? "rgba(8,153,129,0.5)" : "rgba(242,54,69,0.5)",
      })),
    ),
  );
  return vol;
}
