import type { UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import { intervalToSeconds } from "../data/intervals";

/** One trade print for streaming aggregation (no broker / chain required). */
export type TradeTick = {
  /** Unix seconds (UTC). */
  time: number;
  price: number;
  size?: number;
};

export function alignBarOpenTime(unixSec: number, stepSec: number): number {
  const step = Math.max(1, Math.floor(stepSec));
  return unixSec - (unixSec % step);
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
  return typeof stepSecOrInterval === "string"
    ? intervalToSeconds(stepSecOrInterval)
    : stepSecOrInterval;
}

/** Stateful streaming aggregator: ticks → rolling OHLCV bars. */
export function createTickBarBucket(stepSecOrInterval: number | string): TickBarBucket {
  const stepSec = stepFromArg(stepSecOrInterval);
  let current: Bar | null = null;
  let openTime: number | null = null;

  function push(tick: TradeTick): TickBarPushResult {
    const bucket = alignBarOpenTime(tick.time, stepSec);
    const vol = tick.size ?? 0;
    const p = tick.price;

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
      return { bar: current, closedBar };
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
    return { bar: next };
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