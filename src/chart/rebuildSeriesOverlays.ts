import { LineSeries, LineType, type IChartApi } from "./canvasChart";
import {
  bollinger,
  donchian,
  ema,
  ichimoku,
  keltner,
  parabolicSar,
  pivotPointsClassic,
  sma,
  supertrend,
} from "../lib/indicators";
import type { Bar } from "../data/ohlc";
import { linearRegressionChannel } from "../lib/indicatorsRegressionAroon";
import type { ActiveIndicator } from "./types";
import { attachVwapSeries } from "./attachVwapSeries";
import type { ExtraSeries } from "./rebuildSeriesMain";
import { sanitizeSeriesPoints } from "./rebuildSeriesSanitize";
import { getChartIndicatorData } from "../lib/indicatorCalculations";
import type { IndicatorPrecompute } from "../lib/indicatorPrecompute";

const MA_COLORS = ["#f0b90b", "#e91e63", "#26c6da", "#ab47bc", "#ff7043"];

function posInt(v: number | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.floor(v) : fallback;
}

function nonNegNum(v: number | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
}

function posNum(v: number | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
}

/**
 * Attach price-pane overlay indicators (VWAP, bands, clouds, SAR, pivots, supertrend, MAs).
 * Returns true if the indicator matched an overlay builder.
 */
export function attachOverlayIndicator(
  chart: IChartApi,
  bars: Bar[],
  ind: ActiveIndicator,
  extras: ExtraSeries[],
  indicatorPre?: IndicatorPrecompute,
): boolean {
  const name = ind.name;

  if (attachVwapSeries(chart, bars, ind, extras, indicatorPre)) return true;

  if (/linear\s*regression/i.test(name)) {
    const channel = getChartIndicatorData("linearRegressionChannel", ind, indicatorPre, () => linearRegressionChannel(bars, posInt(ind.period, 100), nonNegNum(ind.stdDev, 2)));
    for (const [data, color, title] of [
      [channel.upper, "#26c6da", "Regression Up"],
      [channel.mid, "#f0b90b", "Regression"],
      [channel.lower, "#26c6da", "Regression Low"],
    ] as const) {
      const line = chart.addSeries(LineSeries, {
        color,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
        title,
      });
      line.setData(sanitizeSeriesPoints(data));
      extras.push(line);
    }
    return true;
  }

  if (/bollinger/i.test(name)) {
    const period = posInt(ind.period, 20);
    const std = nonNegNum(ind.stdDev, 2);
    const bb = getChartIndicatorData("bollinger", ind, indicatorPre, () => bollinger(bars, period, std));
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
      line.setData(sanitizeSeriesPoints(data));
      extras.push(line);
    }
    return true;
  }

  if (/donchian/i.test(name)) {
    const period = posInt(ind.period, 20);
    const ch = getChartIndicatorData("donchian", ind, indicatorPre, () => donchian(bars, period));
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
      line.setData(sanitizeSeriesPoints(data));
      extras.push(line);
    }
    return true;
  }

  if (/keltner/i.test(name)) {
    const period = posInt(ind.period, 20);
    const atrPeriod = posInt(ind.period2, 10);
    const mult = nonNegNum(ind.stdDev, 2);
    const kc = getChartIndicatorData("keltner", ind, indicatorPre, () => keltner(bars, period, atrPeriod, mult));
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
      line.setData(sanitizeSeriesPoints(data));
      extras.push(line);
    }
    return true;
  }

  if (/ichimoku/i.test(name)) {
    const tenkanP = posInt(ind.period, 9);
    const kijunP = posInt(ind.period2, 26);
    const senkouBP = posInt(ind.signalPeriod, 52);
    const cloud = getChartIndicatorData("ichimoku", ind, indicatorPre, () => ichimoku(bars, tenkanP, kijunP, senkouBP, kijunP));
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
      line.setData(sanitizeSeriesPoints(data));
      extras.push(line);
    }
    return true;
  }

  if (/parabolic\s*sar|^sar$/i.test(name)) {
    const step = posNum(ind.stdDev, 0.02);
    const maxAf = Math.max(step, posNum(ind.period2, 20) / 100);
    const sar = getChartIndicatorData("parabolicSar", ind, indicatorPre, () => parabolicSar(bars, step, maxAf));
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
    line.setData(sanitizeSeriesPoints(sar));
    extras.push(line);
    return true;
  }

  if (/pivot/i.test(name)) {
    const piv = getChartIndicatorData("pivotPointsClassic", ind, indicatorPre, () => pivotPointsClassic(bars));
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
      line.setData(sanitizeSeriesPoints(data));
      extras.push(line);
    }
    return true;
  }

  if (/supertrend/i.test(name)) {
    const st = getChartIndicatorData("supertrend", ind, indicatorPre, () => supertrend(bars, posInt(ind.period, 10), posNum(ind.stdDev, 3)));
    const line = chart.addSeries(LineSeries, {
      color: "#26a69a",
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
      crosshairMarkerVisible: false,
    });
    line.setData(sanitizeSeriesPoints(st.line));
    extras.push(line);
    return true;
  }

  return false;
}

/** Fallback moving-average overlay matcher (runs after oscillators so numeric names don't hijack them). */
export function attachMovingAverageOverlay(
  chart: IChartApi,
  bars: Bar[],
  ind: ActiveIndicator,
  extras: ExtraSeries[],
  indicatorPre?: IndicatorPrecompute,
): boolean {
  const name = ind.name;
  if (!(/moving average|sma|ema|wma|hull|vwma|\bma\b|lsma/i.test(name) || /\d+/.test(name))) {
    return false;
  }
  const period = posInt(ind.period ?? Number(name.match(/\d+/)?.[0]), 21);
  const line = chart.addSeries(LineSeries, {
    color: MA_COLORS[extras.length % MA_COLORS.length],
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: true,
    crosshairMarkerVisible: false,
    title: name,
  });
  const data = /sma/i.test(name)
    ? getChartIndicatorData("sma", ind, indicatorPre, () => sma(bars, period))
    : getChartIndicatorData("ema", ind, indicatorPre, () => ema(bars, period));
  line.setData(sanitizeSeriesPoints(data));
  extras.push(line);
  return true;
}
