/**
 * Bar / interval helpers without desk chrome.
 * Prefer `lena-view/data` over the root barrel when you only need synthetic or typed bars.
 */
export {
  generateBars,
  intervalToSeconds,
  toHeikinAshi,
  barsForInterval,
  seriesSeed,
  listKnownIntervals,
  INTERVAL_SECONDS,
} from "./ohlc";
export type { Bar, KnownInterval } from "./ohlc";