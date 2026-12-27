import type { UTCTimestamp } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import type { CompareLinePoint } from "./compareSeries";

/**
 * Filter non-finite OHLC bars, normalize high/low bounds and volume, and enforce
 * strictly ascending timestamps required by native canvas renderer.
 */
export function sanitizeOhlcBars(bars: readonly Bar[]): Bar[] {
  if (!bars.length) return [];
  const out: Bar[] = [];
  let lastTime = -Infinity;

  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    if (!b) continue;
    const t = Number(b.time);
    const o = b.open;
    const h = b.high;
    const l = b.low;
    const c = b.close;
    if (
      !Number.isFinite(t) ||
      !Number.isFinite(o) ||
      !Number.isFinite(h) ||
      !Number.isFinite(l) ||
      !Number.isFinite(c)
    ) {
      continue;
    }
    const normHigh = Math.max(h, o, c);
    const normLow = Math.min(l, o, c);
    const normVol = Number.isFinite(b.volume) && b.volume >= 0 ? b.volume : 0;
    const clean: Bar = {
      time: t as UTCTimestamp,
      open: o,
      high: normHigh,
      low: normLow,
      close: c,
      volume: normVol,
    };

    if (t > lastTime) {
      out.push(clean);
      lastTime = t;
    } else if (t === lastTime && out.length > 0) {
      // Replace duplicate timestamp with latest snapshot instead of throwing in native canvas.
      out[out.length - 1] = clean;
    }
  }

  return out;
}

/** Filter non-finite points and guarantee strictly ascending timestamps for line/histogram series. */
export function sanitizeSeriesPoints<T extends { time: UTCTimestamp; value: number }>(
  pts: readonly T[],
): T[] {
  if (!pts.length) return [];
  const out: T[] = [];
  let lastTime = -Infinity;

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    if (!pt) continue;
    const t = Number(pt.time);
    if (!Number.isFinite(t) || !Number.isFinite(pt.value)) continue;
    if (t > lastTime) {
      out.push(pt);
      lastTime = t;
    } else if (t === lastTime && out.length > 0) {
      out[out.length - 1] = pt;
    }
  }

  return out;
}

/**
 * Compute % change from the first finite non-zero baseline close of a compare leg.
 * Returns empty when no valid non-zero baseline exists, avoiding division by zero or
 * distorted fallback-to-1 scaling.
 */
export function safeComparePercentLineData(
  mainBars: readonly Bar[],
  compareBars: readonly Bar[],
): CompareLinePoint[] {
  if (!compareBars.length) return [];

  const aligned =
    mainBars.length > 0 && compareBars.length > mainBars.length
      ? compareBars.slice(-mainBars.length)
      : compareBars;
  const timeOffset = mainBars.length > aligned.length ? mainBars.length - aligned.length : 0;

  let base: number | null = null;
  for (let i = 0; i < aligned.length; i++) {
    const c = aligned[i]?.close;
    if (typeof c === "number" && Number.isFinite(c) && c !== 0) {
      base = c;
      break;
    }
  }
  if (base == null) return [];

  const out: CompareLinePoint[] = [];
  let lastTime = -Infinity;

  for (let i = 0; i < aligned.length; i++) {
    const b = aligned[i];
    if (!b || !Number.isFinite(b.close)) continue;
    const rawTime = mainBars[timeOffset + i]?.time ?? b.time;
    const t = Number(rawTime);
    if (!Number.isFinite(t)) continue;
    const value = (b.close / base - 1) * 100;
    if (!Number.isFinite(value)) continue;

    if (t > lastTime) {
      out.push({ time: t as UTCTimestamp, value });
      lastTime = t;
    } else if (t === lastTime && out.length > 0) {
      out[out.length - 1] = { time: t as UTCTimestamp, value };
    }
  }

  return out;
}

/** Safe finite percentage change calculation that guards against zero/NaN baselines. */
export function computeOhlcChangePct(close: number, prevClose: number): number {
  if (!Number.isFinite(close) || !Number.isFinite(prevClose) || prevClose === 0) {
    return 0;
  }
  const chg = ((close - prevClose) / prevClose) * 100;
  return Number.isFinite(chg) ? chg : 0;
}
