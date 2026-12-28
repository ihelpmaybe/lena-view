import { HistogramSeries, LineSeries, type IChartApi, type UTCTimestamp } from "./canvasChart";
import { atr } from "../lib/indicatorsCore";
import { adx } from "../lib/indicatorsTrend";
import { aroon } from "../lib/indicatorsRegressionAroon";
import { macd, rsi, stochastic, stochasticRsi } from "../lib/indicatorsOscCore";
import {
  awesomeOscillator,
  cci,
  chaikinMoneyFlow,
  fisherTransform,
  mfi,
  momentum,
  obv,
  ultimateOscillator,
  williamsR,
} from "../lib/indicatorsOscillators";
import type { Bar } from "../data/ohlc";
import type { ActiveIndicator } from "./types";
import type { IndicatorPrecompute } from "../lib/indicatorPrecompute";
import { getChartIndicatorData } from "../lib/indicatorCalculations";
import type { ExtraSeries } from "./rebuildSeriesMain";
import { sanitizeSeriesPoints } from "./rebuildSeriesSanitize";

type LinePoint = { time: UTCTimestamp; value: number };

function posInt(v: number | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.floor(v) : fallback;
}

function addScaledLine(
  chart: IChartApi,
  scaleId: string,
  color: string,
  data: readonly LinePoint[],
  opts?: { lineWidth?: 1 | 2; title?: string; lastValueVisible?: boolean; crosshairMarkerVisible?: boolean },
) {
  const line = chart.addSeries(LineSeries, {
    color,
    lineWidth: opts?.lineWidth ?? 2,
    priceScaleId: scaleId,
    priceLineVisible: false,
    lastValueVisible: opts?.lastValueVisible ?? true,
    ...(opts?.crosshairMarkerVisible === false ? { crosshairMarkerVisible: false } : {}),
    ...(opts?.title ? { title: opts.title } : {}),
  });
  line.setData(sanitizeSeriesPoints(data));
  return line;
}

function configureOscillatorScale(chart: IChartApi, scaleId: string, top = 0.82) {
  chart.priceScale(scaleId).applyOptions({
    scaleMargins: { top, bottom: 0 },
  });
}

/**
 * Attach separate-scale oscillator indicators (RSI, MACD, Stochastic, ATR, ADX, etc.).
 * Returns true if the indicator matched an oscillator builder.
 */
export function attachOscillatorIndicator(
  chart: IChartApi,
  bars: Bar[],
  ind: ActiveIndicator,
  extras: ExtraSeries[],
  nextScaleId: (prefix: string) => string,
  indicatorPre?: IndicatorPrecompute,
): boolean {
  const name = ind.name;

  if (/^aroon$/i.test(name)) {
    const scaleId = nextScaleId("aroon");
    const values = getChartIndicatorData("aroon", ind, indicatorPre, () => aroon(bars, posInt(ind.period, 14)));
    configureOscillatorScale(chart, scaleId);
    extras.push(
      addScaledLine(chart, scaleId, "#26a69a", values.up, { title: "Aroon Up" }),
      addScaledLine(chart, scaleId, "#ef5350", values.down, { title: "Aroon Down" }),
    );
    return true;
  }

  if (/^momentum$/i.test(name)) {
    const scaleId = nextScaleId("mom");
    configureOscillatorScale(chart, scaleId);
    extras.push(addScaledLine(chart, scaleId, "#42a5f5", getChartIndicatorData("momentum", ind, indicatorPre, () => momentum(bars, posInt(ind.period, 10)))));
    return true;
  }

  if (/chaikin/i.test(name)) {
    const scaleId = nextScaleId("cmf");
    configureOscillatorScale(chart, scaleId);
    extras.push(
      addScaledLine(chart, scaleId, "#ff7043", getChartIndicatorData("chaikinMoneyFlow", ind, indicatorPre, () => chaikinMoneyFlow(bars, posInt(ind.period, 20)))),
    );
    return true;
  }

  if (/ultimate/i.test(name)) {
    const scaleId = nextScaleId("uo");
    configureOscillatorScale(chart, scaleId);
    extras.push(
      addScaledLine(
        chart,
        scaleId,
        "#7e57c2",
        getChartIndicatorData("ultimateOscillator", ind, indicatorPre, () => ultimateOscillator(
          bars,
          posInt(ind.period, 7),
          posInt(ind.period2, 14),
          posInt(ind.signalPeriod, 28),
        )),
      ),
    );
    return true;
  }

  if (/stochastic rsi/i.test(name)) {
    const scaleId = nextScaleId("stochrsi");
    const st = getChartIndicatorData("stochasticRsi", ind, indicatorPre, () => stochasticRsi(
      bars,
      posInt(ind.period, 14),
      posInt(ind.signalPeriod, 14),
      posInt(ind.period2, 3),
    ));
    configureOscillatorScale(chart, scaleId);
    extras.push(
      addScaledLine(chart, scaleId, "#26c6da", st.k, { lineWidth: 2, title: "%K" }),
      addScaledLine(chart, scaleId, "#f23645", st.d, { lineWidth: 1, title: "%D" }),
    );
    return true;
  }

  if (/^rsi$/i.test(name)) {
    const scaleId = nextScaleId("rsi");
    const pre = indicatorPre?.byId.get(ind.id);
    const data = pre?.kind === "rsi" ? pre.data : rsi(bars, posInt(ind.period, 14));
    const line = addScaledLine(chart, scaleId, "#e040fb", data);
    configureOscillatorScale(chart, scaleId);
    extras.push(line);
    return true;
  }

  if (/stochastic/i.test(name) && !/stochastic rsi/i.test(name)) {
    const scaleId = nextScaleId("stoch");
    const st = getChartIndicatorData("stochastic", ind, indicatorPre, () => stochastic(bars, posInt(ind.period, 14), posInt(ind.period2, 3)));
    configureOscillatorScale(chart, scaleId);
    extras.push(
      addScaledLine(chart, scaleId, "#26c6da", st.k, { lineWidth: 2, title: "%K" }),
      addScaledLine(chart, scaleId, "#f23645", st.d, { lineWidth: 1, title: "%D" }),
    );
    return true;
  }

  if (/^atr$/i.test(name)) {
    const scaleId = nextScaleId("atr");
    const line = addScaledLine(chart, scaleId, "#ff9800", getChartIndicatorData("atr", ind, indicatorPre, () => atr(bars, posInt(ind.period, 14))));
    configureOscillatorScale(chart, scaleId);
    extras.push(line);
    return true;
  }

  if (/^adx$/i.test(name)) {
    const scaleId = nextScaleId("adx");
    const d = getChartIndicatorData("adx", ind, indicatorPre, () => adx(bars, posInt(ind.period, 14)));
    configureOscillatorScale(chart, scaleId);
    extras.push(
      addScaledLine(chart, scaleId, "#089981", d.plusDi, { lineWidth: 1, title: "+DI" }),
      addScaledLine(chart, scaleId, "#f23645", d.minusDi, { lineWidth: 1, title: "-DI" }),
      addScaledLine(chart, scaleId, "#f0b90b", d.adx, { lineWidth: 2, title: "ADX" }),
    );
    return true;
  }

  if (/^cci$/i.test(name)) {
    const scaleId = nextScaleId("cci");
    const line = addScaledLine(chart, scaleId, "#26c6da", getChartIndicatorData("cci", ind, indicatorPre, () => cci(bars, posInt(ind.period, 20))));
    configureOscillatorScale(chart, scaleId);
    extras.push(line);
    return true;
  }

  if (/^obv$/i.test(name)) {
    const scaleId = nextScaleId("obv");
    const line = addScaledLine(chart, scaleId, "#7c4dff", getChartIndicatorData("obv", ind, indicatorPre, () => obv(bars)));
    configureOscillatorScale(chart, scaleId);
    extras.push(line);
    return true;
  }

  if (/money flow index/i.test(name)) {
    const scaleId = nextScaleId("mfi");
    const line = addScaledLine(chart, scaleId, "#e040fb", getChartIndicatorData("mfi", ind, indicatorPre, () => mfi(bars, posInt(ind.period, 14))));
    configureOscillatorScale(chart, scaleId);
    extras.push(line);
    return true;
  }

  if (/awesome oscillator/i.test(name)) {
    const scaleId = nextScaleId("ao");
    const hist = chart.addSeries(HistogramSeries, {
      priceScaleId: scaleId,
      priceLineVisible: false,
      lastValueVisible: true,
    });
    configureOscillatorScale(chart, scaleId);
    hist.setData(sanitizeSeriesPoints(getChartIndicatorData("awesomeOscillator", ind, indicatorPre, () => awesomeOscillator(bars))));
    extras.push(hist);
    return true;
  }

  if (/williams\s*%?\s*r/i.test(name)) {
    const scaleId = nextScaleId("willr");
    const line = addScaledLine(chart, scaleId, "#ab47bc", getChartIndicatorData("williamsR", ind, indicatorPre, () => williamsR(bars, posInt(ind.period, 14))));
    configureOscillatorScale(chart, scaleId);
    extras.push(line);
    return true;
  }

  if (/fisher transform/i.test(name)) {
    const scaleId = nextScaleId("fisher");
    const line = addScaledLine(
      chart,
      scaleId,
      "#00bcd4",
      getChartIndicatorData("fisherTransform", ind, indicatorPre, () => fisherTransform(bars, posInt(ind.period, 9))),
    );
    configureOscillatorScale(chart, scaleId);
    extras.push(line);
    return true;
  }

  if (/macd/i.test(name)) {
    const scaleId = nextScaleId("macd");
    const fast = posInt(ind.period, 12);
    const slow = posInt(ind.period2, 26);
    const signal = posInt(ind.signalPeriod, 9);
    const pre = indicatorPre?.byId.get(ind.id);
    const m = pre?.kind === "macd" ? pre.data : macd(bars, fast, slow, signal);
    const hist = chart.addSeries(HistogramSeries, {
      priceScaleId: scaleId,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    configureOscillatorScale(chart, scaleId, 0.8);
    hist.setData(sanitizeSeriesPoints(m.hist));
    const macdLine = addScaledLine(chart, scaleId, "#7c4dff", m.macd, {
      lineWidth: 1,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const sig = addScaledLine(chart, scaleId, "#f23645", m.signal, {
      lineWidth: 1,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    extras.push(hist, macdLine, sig);
    return true;
  }

  return false;
}
