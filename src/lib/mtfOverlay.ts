/**
 * Multi-timeframe overlay — aggregate lower-TF bars into higher-TF OHLC ghosts.
 */
import type { UTCTimestamp } from "../chart/canvasChart";
import type { Bar } from "../data/ohlc";
import type { IntervalId } from "../data/markets";
import { intervalToSeconds } from "../data/intervals.ts";

/** Next higher TF for overlay (desk toggle). */
export const MTF_HIGHER: Partial<Record<IntervalId, IntervalId>> = {
  "1m": "5m",
  "3m": "15m",
  "5m": "15m",
  "15m": "1H",
  "30m": "2H",
  "45m": "4H",
  "1H": "4H",
  "2H": "1D",
  "3H": "1D",
  "4H": "1D",
  "6H": "1D",
  "8H": "1D",
  "1D": "1W",
  "1W": "1M",
};

export function higherIntervalFor(interval: IntervalId): IntervalId | null {
  const known = MTF_HIGHER[interval];
  if (known) return known;
  if (/^\d+[sm]$/.test(interval)) {
    const seconds = intervalToSeconds(interval);
    const candidates: IntervalId[] = [
      "1s", "5s", "15s", "30s", "1m", "3m", "5m", "15m", "30m", "45m",
      "1H", "2H", "3H", "4H", "6H", "8H", "1D", "1W", "1M",
    ];
    return candidates.find((candidate) => intervalToSeconds(candidate) > seconds) ?? null;
  }
  return null;
}

/** Bucket bars into a coarser interval (open of bucket = aligned unix). */
export function aggregateBarsToInterval(bars: Bar[], targetInterval: string): Bar[] {
  if (!bars.length) return [];
  const step = intervalToSeconds(targetInterval);
  if (!Number.isFinite(step) || step <= 0) return bars.slice();

  type BucketAcc = { bar: Bar; firstT: number; lastT: number };
  const buckets = new Map<number, BucketAcc>();

  for (const b of bars) {
    const t = b.time as number;
    if (
      !Number.isFinite(t) ||
      !Number.isFinite(b.open) ||
      !Number.isFinite(b.high) ||
      !Number.isFinite(b.low) ||
      !Number.isFinite(b.close)
    ) {
      continue;
    }
    const barHi = Math.max(b.open, b.high, b.low, b.close);
    const barLo = Math.min(b.open, b.high, b.low, b.close);
    const vol = Number.isFinite(b.volume) && b.volume > 0 ? b.volume : 0;
    const openT = Math.floor(t / step) * step;
    const acc = buckets.get(openT);
    if (!acc) {
      buckets.set(openT, {
        bar: {
          time: openT as UTCTimestamp,
          open: b.open,
          high: barHi,
          low: barLo,
          close: b.close,
          volume: vol,
        },
        firstT: t,
        lastT: t,
      });
    } else {
      if (t < acc.firstT) {
        acc.firstT = t;
        acc.bar.open = b.open;
      }
      if (t >= acc.lastT) {
        acc.lastT = t;
        acc.bar.close = b.close;
      }
      acc.bar.high = Math.max(acc.bar.high, barHi);
      acc.bar.low = Math.min(acc.bar.low, barLo);
      acc.bar.volume += vol;
    }
  }

  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, acc]) => acc.bar);
}
