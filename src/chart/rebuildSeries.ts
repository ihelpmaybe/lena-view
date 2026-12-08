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
} from "lightweight-charts";
import {
  adx,
  atr,
  awesomeOscillator,
  bollinger,
  cci,
  chaikinMoneyFlow,
  donchian,
  ema,
  fisherTransform,
  ichimoku,
  keltner,
  macd,
  mfi,
  momentum,
  obv,
  parabolicSar,
  pivotPointsClassic,
  rsi,
  sma,
  stochastic,
  stochasticRsi,
  supertrend,
  ultimateOscillator,
  williamsR,
} from "../lib/indicators";
import {
  candlestickSeriesOptions,
  mainSeriesKind,
  prepareMainBars,
} from "./chartStyleSeries";
import { applyComparePriceScale, comparePercentLineData } from "./compareSeries";
import { symbolColor } from "../lib/symbolColor";
import type { LenaChartProps } from "./types";
import type { Bar } from "../data/ohlc";
import { intervalToSeconds } from "../data/ohlc";
import { attachVwapSeries } from "./attachVwapSeries";
import { mapBarsForSessionBreaks } from "./sessionBreaks";
import { syncVolumePane } from "./volumePane";
import type { IndicatorPrecompute } from "../lib/indicatorPrecompute";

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

/** Remove main/vol/indicator series from the chart (symbol change / empty feed). */
export function disposeSeriesBundle(chart: IChartApi, bundle: Partial<SeriesBundle>) {
  killSeries(chart, bundle.main ?? null);
  killSeries(chart, bundle.vol ?? null);
  for (const s of bundle.extras ?? []) killSeries(chart, s);
}

/** Build main + indicator + compare series onto an existing chart. */
export function rebuildSeries(
  chart: IChartApi,
  p: Pick<
    LenaChartProps,
    | "bars"
    | "chartStyle"
    | "indicators"
    | "compareBars"
    | "compareSymbols"
    | "symbol"
    | "interval"
    | "pctScale"
    | "invertScale"
    | "autoScale"
    | "compareDualAxis"
  > & { sessionBreaks?: boolean; indicatorPre?: IndicatorPrecompute },
  prev?: Partial<SeriesBundle> | null,
): SeriesBundle {
  killSeries(chart, prev?.main ?? null);
  killSeries(chart, prev?.vol ?? null);
  for (const s of prev?.extras ?? []) killSeries(chart, s);

  const active = p.indicators.filter((i) => i.visible !== false);
  const showVolume = active.some((i) => /^volume$/i.test(i.name));
  const volPaneIndex = syncVolumePane(chart, showVolume, p.symbol);

  const style = p.chartStyle;
  const stepSec = intervalToSeconds(p.interval);
  const sessionBreaks = p.sessionBreaks ?? false;
  const spaced = mapBarsForSessionBreaks(p.bars, stepSec, sessionBreaks);
  const bars = prepareMainBars(spaced, style);
  const up = "#089981";
  const dn = "#f23645";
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
    series.setData(bars.map((b: Bar) => ({ time: b.time, value: b.close })));
  } else if (style === "area" || style === "columns" || style === "highLow") {
    series = chart.addSeries(AreaSeries, {
      lineColor: "#7c4dff",
      topColor: "rgba(124,77,255,0.32)",
      bottomColor: "rgba(124,77,255,0.02)",
      lineWidth: 2,
    });
    series.setData(bars.map((b: Bar) => ({ time: b.time, value: b.close })));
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
    series.setData(bars.map((b: Bar) => ({ time: b.time, value: b.close })));
  } else {
    series = chart.addSeries(CandlestickSeries, candlestickSeriesOptions(style));
    series.setData(bars);
  }

  const extras: ExtraSeries[] = [];
  let vol: ISeriesApi<"Histogram"> | null = null;

  if (showVolume && volPaneIndex != null) {
    vol = chart.addSeries(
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

    if (attachVwapSeries(chart, bars, ind, extras)) continue;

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

    if (/donchian/i.test(name)) {
      const period = ind.period ?? 20;
      const ch = donchian(bars, period);
      for (const [data, color, title] of [
        [ch.upper, "#26c6da", "Donchian Up"],
        [ch.mid, "#787b86", "Donchian Mid"],
        [ch.lower, "#26c6da", "Donchian Low"],
      ] as const) {
        const line = chart.addSeries(LineSeries, {
          color,
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
          title,
        });
        line.setData(data);
        extras.push(line);
      }
      continue;
    }

    if (/keltner/i.test(name)) {
      const period = ind.period ?? 20;
      const atrPeriod = ind.period2 ?? 10;
      const mult = ind.stdDev ?? 2;
      const kc = keltner(bars, period, atrPeriod, mult);
      for (const [data, color, title] of [
        [kc.upper, "#e91e63", "Keltner Up"],
        [kc.mid, "#f0b90b", "Keltner Mid"],
        [kc.lower, "#e91e63", "Keltner Low"],
      ] as const) {
        const line = chart.addSeries(LineSeries, {
          color,
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
          title,
        });
        line.setData(data);
        extras.push(line);
      }
      continue;
    }

    if (/ichimoku/i.test(name)) {
      const tenkanP = ind.period ?? 9;
      const kijunP = ind.period2 ?? 26;
      const senkouBP = ind.signalPeriod ?? 52;
      const cloud = ichimoku(bars, tenkanP, kijunP, senkouBP, kijunP);
      const lines: [typeof cloud.tenkan, string, string][] = [
        [cloud.tenkan, "#2196f3", "Tenkan"],
        [cloud.kijun, "#f23645", "Kijun"],
        [cloud.spanA, "#089981", "Span A"],
        [cloud.spanB, "#e91e63", "Span B"],
        [cloud.chikou, "#787b86", "Chikou"],
      ];
      for (const [data, color, title] of lines) {
        const line = chart.addSeries(LineSeries, {
          color,
          lineWidth: title.startsWith("Span") ? 1 : 2,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
          title,
        });
        line.setData(data);
        extras.push(line);
      }
      continue;
    }

    if (/parabolic\s*sar|^sar$/i.test(name)) {
      const step = ind.stdDev ?? 0.02;
      const maxAf = (ind.period2 ?? 20) / 100;
      const sar = parabolicSar(bars, step, maxAf);
      const line = chart.addSeries(LineSeries, {
        color: "#ef5350",
        lineWidth: 1,
        lineType: LineType.Simple,
        pointMarkersVisible: true,
        pointMarkersRadius: 2,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
        title: "SAR",
      });
      line.setData(sar);
      extras.push(line);
      continue;
    }

    if (/pivot/i.test(name)) {
      const piv = pivotPointsClassic(bars);
      for (const [data, color] of [
        [piv.pp, "#f0b90b"],
        [piv.r1, "#ef5350"],
        [piv.r2, "#e57373"],
        [piv.s1, "#26a69a"],
        [piv.s2, "#80cbc4"],
      ] as const) {
        const line = chart.addSeries(LineSeries, {
          color,
          lineWidth: 1,
          lineType: LineType.WithSteps,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        });
        line.setData(data);
        extras.push(line);
      }
      continue;
    }
if (/supertrend/i.test(name)) {
      const st = supertrend(bars, ind.period ?? 10, ind.stdDev ?? 3);
      const line = chart.addSeries(LineSeries, {
        color: "#26a69a",
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: true,
        crosshairMarkerVisible: false,
      });
      line.setData(st.line);
      extras.push(line);
      continue;
    }

    if (/^momentum$/i.test(name)) {
      const scaleId = `mom-${pane++}`;
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      const line = chart.addSeries(LineSeries, {
        color: "#42a5f5",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      line.setData(momentum(bars, ind.period ?? 10));
      extras.push(line);
      continue;
    }

    if (/chaikin/i.test(name)) {
      const scaleId = `cmf-${pane++}`;
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      const line = chart.addSeries(LineSeries, {
        color: "#ff7043",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      line.setData(chaikinMoneyFlow(bars, ind.period ?? 20));
      extras.push(line);
      continue;
    }

    if (/ultimate/i.test(name)) {
      const scaleId = `uo-${pane++}`;
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      const line = chart.addSeries(LineSeries, {
        color: "#7e57c2",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      line.setData(
        ultimateOscillator(
          bars,
          ind.period ?? 7,
          ind.period2 ?? 14,
          ind.signalPeriod ?? 28,
        ),
      );
      extras.push(line);
      continue;
    }

    if (/stochastic rsi/i.test(name)) {
      const scaleId = `stochrsi-${pane++}`;
      const st = stochasticRsi(
        bars,
        ind.period ?? 14,
        ind.signalPeriod ?? 14,
        ind.period2 ?? 3,
      );
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      const kLine = chart.addSeries(LineSeries, {
        color: "#26c6da",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
        title: "%K",
      });
      kLine.setData(st.k);
      const dLine = chart.addSeries(LineSeries, {
        color: "#f23645",
        lineWidth: 1,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
        title: "%D",
      });
      dLine.setData(st.d);
      extras.push(kLine, dLine);
      continue;
    }

    if (/^rsi$/i.test(name)) {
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
      {
        const pre = p.indicatorPre?.byId.get(ind.id);
        const data =
          pre?.kind === "rsi" ? pre.data : rsi(bars, ind.period ?? 14);
        line.setData(data);
      }
      extras.push(line);
      continue;
    }

    if (/stochastic/i.test(name) && !/stochastic rsi/i.test(name)) {
      const scaleId = `stoch-${pane++}`;
      const st = stochastic(bars, ind.period ?? 14, ind.period2 ?? 3);
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      const kLine = chart.addSeries(LineSeries, {
        color: "#26c6da",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
        title: "%K",
      });
      kLine.setData(st.k);
      const dLine = chart.addSeries(LineSeries, {
        color: "#f23645",
        lineWidth: 1,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
        title: "%D",
      });
      dLine.setData(st.d);
      extras.push(kLine, dLine);
      continue;
    }

    if (/^atr$/i.test(name)) {
      const scaleId = `atr-${pane++}`;
      const line = chart.addSeries(LineSeries, {
        color: "#ff9800",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      line.setData(atr(bars, ind.period ?? 14));
      extras.push(line);
      continue;
    }

    if (/^adx$/i.test(name)) {
      const scaleId = `adx-${pane++}`;
      const d = adx(bars, ind.period ?? 14);
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      const plusLine = chart.addSeries(LineSeries, {
        color: "#089981",
        lineWidth: 1,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
        title: "+DI",
      });
      plusLine.setData(d.plusDi);
      const minusLine = chart.addSeries(LineSeries, {
        color: "#f23645",
        lineWidth: 1,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
        title: "-DI",
      });
      minusLine.setData(d.minusDi);
      const adxLine = chart.addSeries(LineSeries, {
        color: "#f0b90b",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
        title: "ADX",
      });
      adxLine.setData(d.adx);
      extras.push(plusLine, minusLine, adxLine);
      continue;
    }

    if (/^cci$/i.test(name)) {
      const scaleId = `cci-${pane++}`;
      const line = chart.addSeries(LineSeries, {
        color: "#26c6da",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      line.setData(cci(bars, ind.period ?? 20));
      extras.push(line);
      continue;
    }

    if (/^obv$/i.test(name)) {
      const scaleId = `obv-${pane++}`;
      const line = chart.addSeries(LineSeries, {
        color: "#7c4dff",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      line.setData(obv(bars));
      extras.push(line);
      continue;
    }

    if (/money flow index/i.test(name)) {
      const scaleId = `mfi-${pane++}`;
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
      line.setData(mfi(bars, ind.period ?? 14));
      extras.push(line);
      continue;
    }

    if (/awesome oscillator/i.test(name)) {
      const scaleId = `ao-${pane++}`;
      const hist = chart.addSeries(HistogramSeries, {
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      hist.setData(awesomeOscillator(bars));
      extras.push(hist);
      continue;
    }

    if (/williams\s*%?\s*r/i.test(name)) {
      const scaleId = `willr-${pane++}`;
      const line = chart.addSeries(LineSeries, {
        color: "#ab47bc",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      line.setData(williamsR(bars, ind.period ?? 14));
      extras.push(line);
      continue;
    }

    if (/fisher transform/i.test(name)) {
      const scaleId = `fisher-${pane++}`;
      const line = chart.addSeries(LineSeries, {
        color: "#00bcd4",
        lineWidth: 2,
        priceScaleId: scaleId,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      chart.priceScale(scaleId).applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      line.setData(fisherTransform(bars, ind.period ?? 9));
      extras.push(line);
      continue;
    }

    if (/macd/i.test(name)) {
      const scaleId = `macd-${pane++}`;
      const fast = ind.period ?? 12;
      const slow = ind.period2 ?? 26;
      const signal = ind.signalPeriod ?? 9;
      const pre = p.indicatorPre?.byId.get(ind.id);
      const m =
        pre?.kind === "macd" ? pre.data : macd(bars, fast, slow, signal);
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
    const lineData = comparePercentLineData(bars, cmp);
    if (!lineData.length) return;
    const sym = p.compareSymbols?.[idx] ?? `compare-${idx}`;
    const line = chart.addSeries(LineSeries, {
      color: symbolColor(sym, "compare"),
      lineWidth: 2,
      priceScaleId: "compare",
      priceLineVisible: false,
      title: sym,
    });
    line.setData(lineData);
    extras.push(line);
  });

  applyComparePriceScale(chart, {
    pctScale: p.pctScale ?? false,
    hasCompare: (p.compareBars?.length ?? 0) > 0,
    invertScale: p.invertScale,
    autoScale: p.autoScale,
    dualAxis: p.compareDualAxis ?? false,
  });

  return { main: series, vol, extras };
}

/**
 * Replace only the main pane series (chart style toggle).
 * Keeps volume + indicator + compare extras so pure style swaps avoid a full rebuild.
 */
export function restyleMainSeries(
  chart: IChartApi,
  p: Pick<LenaChartProps, "bars" | "chartStyle" | "interval"> & { sessionBreaks?: boolean },
  prevMain: MainSeries | null,
): MainSeries {
  killSeries(chart, prevMain);
  const style = p.chartStyle;
  const stepSec = intervalToSeconds(p.interval);
  const spaced = mapBarsForSessionBreaks(p.bars, stepSec, p.sessionBreaks ?? false);
  const bars = prepareMainBars(spaced, style);
  const up = "#089981";
  const dn = "#f23645";
  void mainSeriesKind(style);

  if (style === "bars" || style === "hlc") {
    const series = chart.addSeries(BarSeries, {
      upColor: up,
      downColor: dn,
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
    series.setData(bars.map((b: Bar) => ({ time: b.time, value: b.close })));
    return series;
  }
  if (style === "area" || style === "columns" || style === "highLow") {
    const series = chart.addSeries(AreaSeries, {
      lineColor: "#7c4dff",
      topColor: "rgba(124,77,255,0.32)",
      bottomColor: "rgba(124,77,255,0.02)",
      lineWidth: 2,
    });
    series.setData(bars.map((b: Bar) => ({ time: b.time, value: b.close })));
    return series;
  }
  if (style === "baseline") {
    const base = bars[Math.floor(bars.length * 0.72)]?.close ?? bars[0]?.close ?? 0;
    const series = chart.addSeries(BaselineSeries, {
      baseValue: { type: "price", price: base },
      topLineColor: up,
      topFillColor1: "rgba(8,153,129,0.28)",
      topFillColor2: "rgba(8,153,129,0.02)",
      bottomLineColor: dn,
      bottomFillColor1: "rgba(242,54,69,0.02)",
      bottomFillColor2: "rgba(242,54,69,0.28)",
      lineWidth: 2,
    });
    series.setData(bars.map((b: Bar) => ({ time: b.time, value: b.close })));
    return series;
  }
  const series = chart.addSeries(CandlestickSeries, candlestickSeriesOptions(style));
  series.setData(bars);
  return series;
}

