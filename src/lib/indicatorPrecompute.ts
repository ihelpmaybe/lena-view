import type { Bar } from "../data/ohlc";
import type { ActiveIndicator } from "../chart/types";
import type { macd, rsi } from "./indicators";
import {
  computeChartIndicatorsAsync,
  computeMacdAsync,
  computeRsiAsync,
  indicatorWorkerUsesMainThreadOnly,
} from "./indicatorCalcBridge.ts";
import {
  resolveChartIndicator,
  type CalculatedIndicatorEntry,
  type ChartIndicatorJob,
} from "./indicatorCalculations.ts";

export type IndicatorPrecomputeEntry =
  | { kind: "rsi"; data: ReturnType<typeof rsi> }
  | { kind: "macd"; data: ReturnType<typeof macd> }
  | CalculatedIndicatorEntry;

export type IndicatorPrecompute = {
  byId: Map<string, IndicatorPrecomputeEntry>;
};

/** Prefetch visible chart indicators via worker; chart builders retain synchronous fallbacks. */
export async function precomputeWorkerIndicators(
  bars: Bar[],
  indicators: ActiveIndicator[],
): Promise<IndicatorPrecompute> {
  const byId = new Map<string, IndicatorPrecomputeEntry>();
  const tasks: Promise<void>[] = [];
  const batch: { id: string; job: ChartIndicatorJob }[] = [];
  const mainThreadOnly = indicatorWorkerUsesMainThreadOnly();

  for (const ind of indicators) {
    if (ind.visible === false) continue;
    const resolved = resolveChartIndicator(ind);
    if (!resolved) continue;
    if (resolved.kind === "rsi") {
      const period = ind.period ?? 14;
      tasks.push(
        computeRsiAsync(bars, period).then((data) => {
          byId.set(ind.id, { kind: "rsi", data });
        }),
      );
      continue;
    }
    if (resolved.kind === "macd") {
      const fast = ind.period ?? 12;
      const slow = ind.period2 ?? 26;
      const signal = ind.signalPeriod ?? 9;
      tasks.push(
        computeMacdAsync(bars, fast, slow, signal).then((data) => {
          byId.set(ind.id, { kind: "macd", data });
        }),
      );
      continue;
    }
    if (!mainThreadOnly && "args" in resolved) batch.push({ id: ind.id, job: resolved });
  }

  if (batch.length) {
    tasks.push(
      computeChartIndicatorsAsync(
        bars,
        batch.map((item) => item.job),
      ).then((results) => {
        results.forEach((entry, i) => {
          const item = batch[i];
          if (entry && item) byId.set(item.id, entry);
        });
      }),
    );
  }

  await Promise.all(tasks);
  return { byId };
}
