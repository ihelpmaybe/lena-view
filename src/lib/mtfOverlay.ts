/**
 * Multi-timeframe overlay — aggregate lower-TF bars into higher-TF OHLC ghosts.
 */
import type { UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import type { IntervalId } from "../data/markets";
import { intervalToSeconds } from "../data/intervals";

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
  return MTF_HIGHER[interval] ?? null;
}

/** Bucket bars into a coarser interval (open of bucket = aligned unix). */
export function aggregateBarsToInterval(bars: Bar[], targetInterval: string): Bar[] {
  if (!bars.length) return [];
  const step = intervalToSeconds(targetInterval);
  if (!Number.isFinite(step) || step <= 0) return bars.slice();

  const out: Bar[] = [];
  let cur: Bar | null = null;
  let bucket = NaN;

  for (const b of bars) {
    const t = b.time as number;
    if (!Number.isFinite(t)) continue;
    const openT = Math.floor(t / step) * step;
    if (bucket !== openT || !cur) {
      if (cur) out.push(cur);
      cur = {
        time: openT as UTCTimestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        volume: Number.isFinite(b.volume) ? b.volume : 0,
      };
      bucket = openT;
    } else {
      cur.high = Math.max(cur.high, b.high);
      cur.low = Math.min(cur.low, b.low);
      cur.close = b.close;
      if (Number.isFinite(b.volume)) cur.volume += b.volume;
    }
  }
  if (cur) out.push(cur);
  return out;
}
