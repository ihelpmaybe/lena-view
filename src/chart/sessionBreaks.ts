import type { UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";

/** Equal-width bars on the time scale (session breaks off). */
export function compressBarTimes(bars: Bar[], stepSec: number): Bar[] {
  if (!bars.length) return bars;
  const step = stepSec > 0 ? stepSec : 1;
  const t0 = bars[0].time;
  return bars.map((b, i) => ({ ...b, time: (t0 + i * step) as UTCTimestamp }));
}

/**
 * Time-proportional spacing: keep feed gaps and add overnight skips on day rollover (intraday).
 * Used when session breaks are on (TradingView-style gaps).
 */
export function expandSessionBarTimes(bars: Bar[], stepSec: number): Bar[] {
  if (bars.length < 2 || stepSec <= 0) return bars;
  const out: Bar[] = [];
  let clock = bars[0].time;
  out.push({ ...bars[0], time: clock });
  const overnightPad =
    stepSec < 86_400 ? Math.min(16 * 3600, Math.max(stepSec * 8, 3600)) : 0;

  for (let i = 1; i < bars.length; i++) {
    const prevSrc = bars[i - 1].time;
    const src = bars[i].time;
    const feedGap = src - prevSrc;
    let delta = feedGap > stepSec * 1.5 ? feedGap : stepSec;
    if (
      overnightPad > 0 &&
      Math.floor(src / 86_400) > Math.floor(prevSrc / 86_400)
    ) {
      delta += overnightPad;
    }
    clock = (clock + delta) as UTCTimestamp;
    out.push({ ...bars[i], time: clock });
  }
  return out;
}

export function mapBarsForSessionBreaks(
  bars: Bar[],
  stepSec: number,
  sessionBreaks: boolean,
): Bar[] {
  if (!bars.length) return bars;
  return sessionBreaks
    ? expandSessionBarTimes(bars, stepSec)
    : compressBarTimes(bars, stepSec);
}