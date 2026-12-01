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
  type UTCTimestamp,
} from "lightweight-charts";
import { bollinger, ema, macd, rsi, sma } from "../lib/indicators";
import type { LenaChartProps } from "./types";

export type MainSeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;
export type ExtraSeries = ISeriesApi<"Line" | "Histogram" | "Area">;

export type SeriesBundle = {
  main: MainSeries;
  vol: ISeriesApi<"Histogram"> | null;
  extras: ExtraSeries[];
};

function killSeries(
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

/** Build main + indicator + compare series onto an existing chart. */
export function rebuildSeries(
  chart: IChartApi,
  p: Pick<LenaChartProps, "bars" | "chartStyle" | "indicators" | "compareBars">,
  prev?: Partial<SeriesBundle> | null,
): SeriesBundle {
  killSeries(chart, prev?.main ?? null);
  killSeries(chart, prev?.vol ?? null);
  for (const s of prev?.extras ?? []) killSeries(chart, s);

  const bars = p.bars;
  const up = "#089981";
  const dn = "#f23645";
  const style = p.chartStyle;
  let series: MainSeries;

  if (style === "bars" || style === "hlc") {
    series = chart.addSeries(BarSeries, {
      upColor: up,
      downColor: dn,
      thinBars: style === "hlc",
      openVisible: style !== "hlc",
    });
    series.setData(bars);
  } else if (style === "line" || style === "lineMarkers" || style === "step") {
    series = chart.addSeries(LineSeries, {
      color: "#7c4dff",
      lineWidth: 2,
      lineType: style === "step" ? LineType.WithSteps : LineType.Simple,
      pointMarkersVisible: style === "lineMarkers",
    });
    series.setData(bars.map((b) => ({ time: b.time, value: b.close })));
  } else if (style === "area" || style === "columns" || style === "highLow") {
    series = chart.addSeries(AreaSeries, {
      lineColor: "#7c4dff",
      topColor: "rgba(124,77,255,0.32)",
      bottomColor: "rgba(124,77,255,0.02)",
      lineWidth: 2,
    });
    series.setData(bars.map((b) => ({ time: b.time, value: b.close })));
  } else if (style === "baseline") {
    const base = bars[Math.floor(bars.length * 0.72)]?.close ?? bars[0].close;
    series = chart.addSeries(BaselineSeries, {
      baseValue: { type: "price", price: base },
      topLineColor: up,
      topFillColor1: "rgba(8,153,129,0.28)",
      topFillColor2: "rgba(8,153,129,0.02)",
      bottomLineColor: dn,
      bottomFillColor1: "rgba(242,54,69,0.02)",
      bottomFillColor2: "rgba(242,54,69,0.28)",
      lineWidth: 2,
    });
    series.setData(bars.map((b) => ({ time: b.time, value: b.close })));
  } else {
    series = chart.addSeries(CandlestickSeries, {
      upColor: style === "hollow" ? "#000000" : up,
      downColor: dn,
      borderUpColor: up,
      borderDownColor: dn,
      wickUpColor: up,
      wickDownColor: dn,
    });
    series.setData(bars);
  }

  const extras: ExtraSeries[] = [];
  let vol: ISeriesApi<"Histogram"> | null = null;
  const active = p.indicators.filter((i) => i.visible !== false);

  if (active.some((i) => /volume/i.test(i.name))) {
    vol = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "vol",
    });
    chart.priceScale("vol").applyOptions({
      scaleMargins: { top: 0.75, bottom: 0 },
    });
    vol.setData(
      bars.map((b) => ({
        time: b.time,
        value: b.volume,
        color: b.close >= b.open ? "rgba(8,153,129,0.5)" : "rgba(242,54,69,0.5)",
      })),
    );
  }

  let pane = 0;
  for (const ind of active) {
    const name = ind.name;
    if (/^volume$/i.test(name)) continue;

    if (/bollinger/i.test(name)) {
      const period = ind.period ?? 20;
      const std = ind.stdDev ?? 2;
      const bb = bollinger(bars, period, std);
      for (const [data, color] of [
        [bb.upper, "#7c4dff"],
        [bb.mid, "#f0b90b"],
        [bb.lower, "#7c4dff"],
      ] as const) {
        const line = chart.addSeries(LineSeries, {
          color,
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        });
        line.setData(data);
        extras.push(line);
      }
      continue;
    }

    if (/rsi/i.test(name)) {
      const scaleId = `rsi-${pane++}`;
      const line = chart.addSeries(LineSeries, {
        color: "#e040fb",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      line.setData(rsi(bars, ind.period ?? 14));
      extras.push(line);
      continue;
    }

    if (/macd/i.test(name)) {
      const scaleId = `macd-${pane++}`;
      const fast = ind.period ?? 12;
      const m = macd(bars, fast, Math.round(fast * 2.16), 9);
      const hist = chart.addSeries(HistogramSeries, {
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
      hist.setData(m.hist);
      const macdLine = chart.addSeries(LineSeries, {
        color: "#7c4dff",
        lineWidth: 1,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      macdLine.setData(m.macd);
      const sig = chart.addSeries(LineSeries, {
        color: "#f23645",
        lineWidth: 1,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      sig.setData(m.signal);
      extras.push(hist, macdLine, sig);
      continue;
    }

    if (/moving average|sma|ema|wma|hull|vwma|\bma\b|lsma/i.test(name) || /\d+/.test(name)) {
      const period = ind.period ?? (Number(name.match(/\d+/)?.[0] ?? 21) || 21);
      const colors = ["#f0b90b", "#e91e63", "#26c6da", "#ab47bc", "#ff7043"];
      const line = chart.addSeries(LineSeries, {
        color: colors[extras.length % colors.length],
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: true,
        crosshairMarkerVisible: false,
        title: name,
      });
      line.setData(/sma/i.test(name) ? sma(bars, period) : ema(bars, period));
      extras.push(line);
    }
  }

  (p.compareBars ?? []).forEach((cmp, idx) => {
    if (!cmp.length) return;
    const base = cmp[0].close || 1;
    const line = chart.addSeries(LineSeries, {
      color: idx === 0 ? "#26c6da" : "#ff9800",
      lineWidth: 2,
      priceScaleId: "compare",
      priceLineVisible: false,
    });
    chart.priceScale("compare").applyOptions({ visible: false });
    line.setData(
      cmp.map((b, i) => ({
        time: (bars[i]?.time ?? b.time) as UTCTimestamp,
        value: (b.close / base - 1) * 100,
      })),
    );
    extras.push(line);
  });

  return { main: series, vol, extras };
}
