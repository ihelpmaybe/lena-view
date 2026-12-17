import type { UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import { intervalToSeconds } from "../data/intervals.ts";

/** One trade print for streaming aggregation (no broker / chain required). */
export type TradeTick = {
  /** Unix seconds (UTC). */
  time: number;
  price: number;
  size?: number;
};

export function alignBarOpenTime(unixSec: number, stepSec: number): number {
  const step = Number.isFinite(stepSec) && stepSec >= 1 ? Math.floor(stepSec) : 1;
  return Math.floor(unixSec / step) * step;
}

export type TickBarPushResult = {
  /** Open bucket bar after applying the tick. */
  bar: Bar;
  /** Previous bucket when the tick rolls into a new interval. */
  closedBar?: Bar;
};

export type TickBarBucket = {
  push(tick: TradeTick): TickBarPushResult;
  peek(): Bar | null;
  reset(): void;
};

function stepFromArg(stepSecOrInterval: number | string): number {
  const raw =
    typeof stepSecOrInterval === "string"
      ? intervalToSeconds(stepSecOrInterval)
      : stepSecOrInterval;
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
}

/** Stateful streaming aggregator: ticks → rolling OHLCV bars. */
export function createTickBarBucket(stepSecOrInterval: number | string): TickBarBucket {
  const stepSec = stepFromArg(stepSecOrInterval);
  let current: Bar | null = null;
  let openTime: number | null = null;

  function push(tick: TradeTick): TickBarPushResult {
    if (!Number.isFinite(tick.time) || !Number.isFinite(tick.price)) {
      throw new Error("lena tick bucket: tick time and price must be finite numbers");
    }
    const bucket = alignBarOpenTime(tick.time, stepSec);
    const vol =
      tick.size != null && Number.isFinite(tick.size) && tick.size >= 0 ? tick.size : 0;
    const p = tick.price;

    if (openTime !== null && bucket < openTime && current !== null) {
      return { bar: { ...current } };
    }

    if (openTime === null || bucket !== openTime) {
      const closedBar =
        openTime !== null && current != null ? { ...current } : undefined;
      current = {
        time: bucket as UTCTimestamp,
        open: p,
        high: p,
        low: p,
        close: p,
        volume: vol,
      };
      openTime = bucket;
      return { bar: { ...current }, closedBar };
    }

    const prev = current;
    if (prev == null) {
      throw new Error("lena tick bucket: open bucket without bar");
    }
    const next: Bar = {
      time: prev.time,
      open: prev.open,
      high: Math.max(prev.high, p),
      low: Math.min(prev.low, p),
      close: p,
      volume: prev.volume + vol,
    };
    current = next;
    return { bar: { ...next } };
  }

  return {
    push,
    peek: () => (current ? { ...current } : null),
    reset: () => {
      current = null;
      openTime = null;
    },
  };
}

/** Apply a tick log offline (tests, replay buffers). */
export function bucketTicksIntoBars(
  ticks: TradeTick[],
  stepSecOrInterval: number | string,
): Bar[] {
  const bucket = createTickBarBucket(stepSecOrInterval);
  const bars: Bar[] = [];
  for (const tick of ticks) {
    const { closedBar } = bucket.push(tick);
    if (closedBar) bars.push(closedBar);
  }
  const tail = bucket.peek();
  if (tail) bars.push(tail);
  return bars;
}
