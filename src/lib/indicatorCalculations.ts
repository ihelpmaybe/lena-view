import type { Bar } from "../data/ohlc";
import type { ActiveIndicator } from "../chart/types";
import {
  anchoredVwap,
  atr,
  bollinger,
  donchian,
  ema,
  keltner,
  sma,
  vwap,
} from "./indicatorsCore.ts";
import {
  adx,
  ichimoku,
  parabolicSar,
  pivotPointsClassic,
  supertrend,
} from "./indicatorsTrend.ts";
import { stochastic, stochasticRsi } from "./indicatorsOscCore.ts";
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
} from "./indicatorsOscillators.ts";
import { aroon, linearRegressionChannel } from "./indicatorsRegressionAroon.ts";

const calculations = {
  vwap,
  anchoredVwap,
  linearRegressionChannel,
  bollinger,
  donchian,
  keltner,
  ichimoku,
  parabolicSar,
  pivotPointsClassic,
  supertrend,
  sma,
  ema,
  aroon,
  momentum,
  chaikinMoneyFlow,
  ultimateOscillator,
  stochasticRsi,
  stochastic,
  atr,
  adx,
  cci,
  obv,
  mfi,
  awesomeOscillator,
  williamsR,
  fisherTransform,
};

export type ChartIndicatorKind = keyof typeof calculations;
export type ChartIndicatorData<K extends ChartIndicatorKind> = ReturnType<
  (typeof calculations)[K]
>;

type Tail<T extends unknown[]> = T extends [unknown, ...infer Rest] ? Rest : never;

export type ChartIndicatorJob = {
  [K in ChartIndicatorKind]: {
    kind: K;
    args: Tail<Parameters<(typeof calculations)[K]>>;
  };
}[ChartIndicatorKind];

export type CalculatedIndicatorEntry = {
  [K in ChartIndicatorKind]: {
    kind: K;
    args: Tail<Parameters<(typeof calculations)[K]>>;
    data: ChartIndicatorData<K>;
  };
}[ChartIndicatorKind];

function posInt(v: number | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.floor(v) : fallback;
}

function nonNegNum(v: number | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
}

function posNum(v: number | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
}

/** Resolve calculations in the same precedence order as the chart series builders. */
export function resolveChartIndicator(
  ind: ActiveIndicator,
): ChartIndicatorJob | { kind: "rsi" | "macd" } | null {
  const name = ind.name;
  if (/^volume$/i.test(name)) return null;

  if (/^vwap$/i.test(name)) return { kind: "vwap", args: [] };
  if (/anchored\s*vwap/i.test(name)) {
    return { kind: "anchoredVwap", args: [Math.max(0, (ind.period ?? 1) - 1)] };
  }
  if (/linear\s*regression/i.test(name)) {
    return {
      kind: "linearRegressionChannel",
      args: [posInt(ind.period, 100), nonNegNum(ind.stdDev, 2)],
    };
  }
  if (/bollinger/i.test(name)) {
    return { kind: "bollinger", args: [posInt(ind.period, 20), nonNegNum(ind.stdDev, 2)] };
  }
  if (/donchian/i.test(name)) return { kind: "donchian", args: [posInt(ind.period, 20)] };
  if (/keltner/i.test(name)) {
    return {
      kind: "keltner",
      args: [posInt(ind.period, 20), posInt(ind.period2, 10), nonNegNum(ind.stdDev, 2)],
    };
  }
  if (/ichimoku/i.test(name)) {
    const kijun = posInt(ind.period2, 26);
    return {
      kind: "ichimoku",
      args: [posInt(ind.period, 9), kijun, posInt(ind.signalPeriod, 52), kijun],
    };
  }
  if (/parabolic\s*sar|^sar$/i.test(name)) {
    const step = posNum(ind.stdDev, 0.02);
    const maxAf = Math.max(step, posNum(ind.period2, 20) / 100);
    return { kind: "parabolicSar", args: [step, maxAf] };
  }
  if (/pivot/i.test(name)) return { kind: "pivotPointsClassic", args: [] };
  if (/supertrend/i.test(name)) {
    return { kind: "supertrend", args: [posInt(ind.period, 10), posNum(ind.stdDev, 3)] };
  }

  if (/^aroon$/i.test(name)) return { kind: "aroon", args: [posInt(ind.period, 14)] };
  if (/^momentum$/i.test(name)) return { kind: "momentum", args: [posInt(ind.period, 10)] };
  if (/chaikin/i.test(name)) {
    return { kind: "chaikinMoneyFlow", args: [posInt(ind.period, 20)] };
  }
  if (/ultimate/i.test(name)) {
    return {
      kind: "ultimateOscillator",
      args: [posInt(ind.period, 7), posInt(ind.period2, 14), posInt(ind.signalPeriod, 28)],
    };
  }
  if (/stochastic rsi/i.test(name)) {
    return {
      kind: "stochasticRsi",
      args: [posInt(ind.period, 14), posInt(ind.signalPeriod, 14), posInt(ind.period2, 3)],
    };
  }
  if (/^rsi$/i.test(name)) return { kind: "rsi" };
  if (/stochastic/i.test(name)) {
    return { kind: "stochastic", args: [posInt(ind.period, 14), posInt(ind.period2, 3)] };
  }
  if (/^atr$/i.test(name)) return { kind: "atr", args: [posInt(ind.period, 14)] };
  if (/^adx$/i.test(name)) return { kind: "adx", args: [posInt(ind.period, 14)] };
  if (/^cci$/i.test(name)) return { kind: "cci", args: [posInt(ind.period, 20)] };
  if (/^obv$/i.test(name)) return { kind: "obv", args: [] };
  if (/money flow index/i.test(name)) return { kind: "mfi", args: [posInt(ind.period, 14)] };
  if (/awesome oscillator/i.test(name)) return { kind: "awesomeOscillator", args: [] };
  if (/williams\s*%?\s*r/i.test(name)) {
    return { kind: "williamsR", args: [posInt(ind.period, 14)] };
  }
  if (/fisher transform/i.test(name)) {
    return { kind: "fisherTransform", args: [posInt(ind.period, 9)] };
  }
  if (/macd/i.test(name)) return { kind: "macd" };

  if (/moving average|sma|ema|wma|hull|vwma|\bma\b|lsma/i.test(name) || /\d+/.test(name)) {
    const period = posInt(ind.period ?? Number(name.match(/\d+/)?.[0]), 21);
    return /sma/i.test(name) ? { kind: "sma", args: [period] } : { kind: "ema", args: [period] };
  }
  return null;
}

export function calculateChartIndicator(bars: Bar[], job: ChartIndicatorJob): CalculatedIndicatorEntry {
  if (!Object.prototype.hasOwnProperty.call(calculations, job.kind)) {
    throw new Error("unsupported indicator kind");
  }
  const fn = calculations[job.kind] as (bars: Bar[], ...args: number[]) => unknown;
  return {
    kind: job.kind,
    args: job.args,
    data: fn(bars, ...(job.args as number[])),
  } as CalculatedIndicatorEntry;
}

/** Use a matching worker result, otherwise calculate synchronously on the calling thread. */
export function getChartIndicatorData<K extends ChartIndicatorKind>(
  kind: K,
  ind: ActiveIndicator,
  pre: { byId: Map<string, { kind: string }> } | undefined,
  fallback: () => ChartIndicatorData<K>,
): ChartIndicatorData<K> {
  const entry = pre?.byId.get(ind.id) as CalculatedIndicatorEntry | undefined;
  if (entry && entry.kind === kind && Array.isArray(entry.args)) {
    const expected = resolveChartIndicator(ind);
    if (
      expected &&
      expected.kind === kind &&
      "args" in expected &&
      expected.args.length === entry.args.length &&
      (expected.args as number[]).every((value, i) =>
        Object.is(value, (entry.args as number[])[i]),
      )
    ) {
      return entry.data as ChartIndicatorData<K>;
    }
  }
  return fallback();
}
