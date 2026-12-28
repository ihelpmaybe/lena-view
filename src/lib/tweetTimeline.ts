import type { Drawing } from "../chart/types";
import type { UTCTimestamp } from "../chart/canvasChart";
import { generateBars, type Bar } from "../data/ohlc";
import { intervalToSeconds } from "../data/intervals";

type Timed = { time: number };

const steps = new WeakMap<object, number>();

export function tweetBarStep(bars: readonly Timed[]): number {
  const cached = steps.get(bars);
  if (cached) return cached;
  let step = 0;
  // The smallest regular interval avoids treating gaps between data windows as a candle.
  for (let i = 1; i < bars.length; i++) {
    const diff = bars[i]!.time - bars[i - 1]!.time;
    if (diff > 0 && (!step || diff < step)) step = diff;
  }
  step ||= 3600;
  steps.set(bars, step);
  return step;
}

/** Index of the candle whose time interval contains the timestamp, or -1. */
export function tweetBarIndex(bars: readonly Timed[], time: number, step = tweetBarStep(bars)): number {
  if (!bars.length || !Number.isFinite(time)) return -1;
  let lo = 0;
  let hi = bars.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (bars[mid]!.time <= time) lo = mid + 1;
    else hi = mid;
  }
  const index = lo - 1;
  if (index < 0) return -1;
  return time < bars[index]!.time + step ? index : -1;
}

export function tweetTime(d: Drawing): number {
  return d.kind === "tweet" && d.tweet && Number.isFinite(d.tweet.postedAt)
    ? d.tweet.postedAt
    : d.a.time as number;
}

/** Format Unix chart time in UTC, independent of the viewer's locale and time zone. */
export function formatTweetTimeUTC(time: number): string {
  const date = new Date(time * 1000);
  if (!Number.isFinite(date.getTime())) return "—";
  return `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

export function tweetRangeWarning(bars: readonly Timed[], time: number, interval?: string): string | null {
  if (!bars.length) return null;
  const step = interval ? intervalToSeconds(interval) : tweetBarStep(bars);
  if (tweetBarIndex(bars, time, step) >= 0) return null;
  return `No candle is available for ${formatTweetTimeUTC(time)}. The tweet remains pinned to its posted time.`;
}

/** Add labeled demo candles around tweets outside the default demo data. */
export function extendDemoBarsForTweets(
  bars: Bar[],
  drawings: readonly Drawing[],
  interval: string,
): Bar[] {
  if (!bars.length) return bars;
  const step = intervalToSeconds(interval);
  let result = bars;
  const times = drawings
    .filter((d) => d.kind === "tweet" && d.tweet && Number.isFinite(d.tweet.postedAt))
    .map((d) => d.tweet!.postedAt);

  for (const time of times) {
    if (tweetBarIndex(result, time, step) >= 0) continue;
    const origin = bars[0]!.time as number;
    const center = origin + Math.floor((time - origin) / step) * step;
    const seed = Math.max(0.000001, bars[bars.length - 1]!.close);
    const generated = generateBars(seed, 61, step, Math.abs(center % 10000));
    const existing = new Set(result.map((b) => b.time as number));
    const sorted = result;
    const added: Bar[] = [];
    generated.forEach((bar, i) => {
      const t = center + (i - 30) * step;
      if (existing.has(t) || tweetBarIndex(sorted, t, step) >= 0) return;
      added.push({ ...bar, time: t as UTCTimestamp });
    });
    result = [...result, ...added].sort((a, b) => (a.time as number) - (b.time as number));
  }
  return result === bars ? bars : result.map((bar) => ({ ...bar, preserveTime: true }));
}
