import type { UTCTimestamp } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import { marketCalendarFor, marketSessionKey } from "../lib/marketCalendar.ts";

/** Equal-width bars on the time scale (session breaks off). */
export function compressBarTimes(bars: Bar[], stepSec: number): Bar[] {
  if (!bars.length) return bars;
  const step = Number.isFinite(stepSec) && stepSec > 0 ? stepSec : 1;
  const t0 = bars[0].time;
  if (!Number.isFinite(t0 as number)) return bars;
  return bars.map((b, i) => ({ ...b, time: ((t0 as number) + i * step) as UTCTimestamp }));
}

/**
 * Time-proportional spacing: keep feed gaps and add overnight skips on day rollover (intraday).
 * Used when session breaks are on (session gaps).
 */
export function expandSessionBarTimes(bars: Bar[], stepSec: number, symbol?: string): Bar[] {
  if (bars.length < 2 || !Number.isFinite(stepSec) || stepSec <= 0) return bars;
  const t0 = bars[0].time;
  if (!Number.isFinite(t0 as number)) return bars;
  const out: Bar[] = [];
  let clock = t0;
  out.push({ ...bars[0], time: clock });
  const overnightPad =
    stepSec < 86_400 ? Math.min(16 * 3600, Math.max(stepSec * 8, 3600)) : 0;

  for (let i = 1; i < bars.length; i++) {
    const prevSrc = bars[i - 1].time;
    const src = bars[i].time;
    const feedGap = (src as number) - (prevSrc as number);
    let delta = Number.isFinite(feedGap) && feedGap > stepSec * 1.5 ? feedGap : stepSec;
    if (
      overnightPad > 0 &&
      Number.isFinite(src as number) &&
      Number.isFinite(prevSrc as number) &&
      (symbol
        ? marketCalendarFor(symbol) !== "crypto" &&
          marketSessionKey(src as number, symbol) !== marketSessionKey(prevSrc as number, symbol)
        : Math.floor((src as number) / 86_400) > Math.floor((prevSrc as number) / 86_400))
    ) {
      delta += overnightPad;
    }
    clock = ((clock as number) + delta) as UTCTimestamp;
    out.push({ ...bars[i], time: clock });
  }
  return out;
}

export function mapBarsForSessionBreaks(
  bars: Bar[],
  stepSec: number,
  sessionBreaks: boolean,
  symbol?: string,
): Bar[] {
  if (!bars.length) return bars;
  if (bars.some((bar) => bar.preserveTime)) return bars;
  return sessionBreaks
    ? expandSessionBarTimes(bars, stepSec, symbol)
    : compressBarTimes(bars, stepSec);
}
