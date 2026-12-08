import type { Bar } from "../data/ohlc";
import type { ActiveIndicator } from "../chart/types";
import type { macd, rsi } from "./indicators";
import { computeMacdAsync, computeRsiAsync } from "./indicatorCalcBridge.ts";

export type IndicatorPrecomputeEntry =
  | { kind: "rsi"; data: ReturnType<typeof rsi> }
  | { kind: "macd"; data: ReturnType<typeof macd> };

export type IndicatorPrecompute = {
  byId: Map<string, IndicatorPrecomputeEntry>;
};

/** Prefetch RSI/MACD via worker (main-thread fallback inside bridge). */
export async function precomputeWorkerIndicators(
  bars: Bar[],
  indicators: ActiveIndicator[],
): Promise<IndicatorPrecompute> {
  const byId = new Map<string, IndicatorPrecomputeEntry>();
  const tasks: Promise<void>[] = [];

  for (const ind of indicators) {
    if (ind.visible === false) continue;
    const name = ind.name;
    if (/^rsi$/i.test(name)) {
      const period = ind.period ?? 14;
      tasks.push(
        computeRsiAsync(bars, period).then((data) => {
          byId.set(ind.id, { kind: "rsi", data });
        }),
      );
      continue;
    }
    if (/macd/i.test(name)) {
      const fast = ind.period ?? 12;
      const slow = ind.period2 ?? 26;
      const signal = ind.signalPeriod ?? 9;
      tasks.push(
        computeMacdAsync(bars, fast, slow, signal).then((data) => {
          byId.set(ind.id, { kind: "macd", data });
        }),
      );
    }
  }

  await Promise.all(tasks);
  return { byId };
}