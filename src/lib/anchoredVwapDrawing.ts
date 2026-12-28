import type { Bar } from "../data/ohlc";
import type { ChartPoint } from "../chart/types";
import { anchoredVwap, type IndicatorPoint } from "./indicatorsCore";

export type VwapDrawingBar = {
  time: number;
  high?: unknown;
  low?: unknown;
  close?: unknown;
  volume?: unknown;
};

/** Nearest displayed bar to the anchor time, or -1 when the anchor is in the future. */
export function vwapAnchorIndex(bars: readonly { time: number }[], time: number): number {
  if (!bars.length || !Number.isFinite(time)) return -1;
  const first = Number(bars[0]!.time);
  if (time <= first) return 0;
  const last = bars.length - 1;
  const lastTime = Number(bars[last]!.time);
  if (time >= lastTime) {
    if (time === lastTime) return last;
    const step = last > 0 ? lastTime - Number(bars[last - 1]!.time) : 0;
    return step > 0 && time - lastTime < step / 2 ? last : -1;
  }
  let lo = 0;
  let hi = last;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (Number(bars[mid]!.time) < time) lo = mid + 1;
    else hi = mid;
  }
  const prev = Math.max(0, lo - 1);
  return time - Number(bars[prev]!.time) < Number(bars[lo]!.time) - time ? prev : lo;
}

export function anchoredVwapDrawingPoints(
  bars: readonly VwapDrawingBar[],
  anchor: ChartPoint,
): IndicatorPoint[] {
  const index = vwapAnchorIndex(bars, Number(anchor.time));
  if (index < 0) return [];
  return anchoredVwap(bars as readonly Bar[] as Bar[], index);
}
