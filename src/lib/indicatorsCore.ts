import type { Bar } from "../data/ohlc";

export type IndicatorPoint = { time: Bar["time"]; value: number };

/** Normalize a positive integer period; returns null on invalid / <= 0 / non-finite input. */
export function toValidPeriod(period: number): number | null {
  if (!Number.isFinite(period)) return null;
  const p = Math.floor(period);
  return p >= 1 ? p : null;
}

/** Typical price for volume-weighted calcs (HLC/3). */
export function typicalPrice(b: Bar): number {
  return (b.high + b.low + b.close) / 3;
}

/** Bill Williams median price (HL/2). */
export function medianPrice(b: Bar): number {
  return (b.high + b.low) / 2;
}

/** Wilder smoothing (RMA): first value = SMA of first `period` samples, then RMA. */
export function wilderSmooth(samples: number[], period: number): number[] {
  const out: number[] = [];
  const p = toValidPeriod(period);
  if (p == null || samples.length < p) return out;

  let sum = 0;
  for (let i = 0; i < p; i++) {
    const v = samples[i]!;
    if (!Number.isFinite(v)) return out;
    sum += v;
  }
  let prev = sum / p;
  out.push(prev);
  for (let i = p; i < samples.length; i++) {
    const v = samples[i]!;
    const sample = Number.isFinite(v) ? v : prev;
    prev = (prev * (p - 1) + sample) / p;
    out.push(prev);
  }
  return out;
}

export function sma(bars: Bar[], period: number): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p) return out;

  let sum = 0;
  let invalid = 0;
  for (let i = 0; i < bars.length; i++) {
    const c = bars[i]!.close;
    if (Number.isFinite(c)) sum += c;
    else invalid++;

    if (i >= p) {
      const old = bars[i - p]!.close;
      if (Number.isFinite(old)) sum -= old;
      else invalid--;
    }

    if (i >= p - 1 && invalid === 0) {
      out.push({ time: bars[i]!.time, value: sum / p });
    }
  }
  return out;
}

export function ema(bars: Bar[], period: number): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p) return out;

  const k = 2 / (p + 1);
  let prev: number | null = null;
  let seen = 0;

  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    if (!Number.isFinite(b.close)) continue;
    const v: number = prev === null ? b.close : b.close * k + prev * (1 - k);
    prev = v;
    seen++;
    if (seen >= p) out.push({ time: b.time, value: v });
  }
  return out;
}

export function bollinger(bars: Bar[], period = 20, mult = 2) {
  const p = toValidPeriod(period);
  if (p == null || !Number.isFinite(mult) || mult < 0 || bars.length < p) {
    return {
      mid: [] as IndicatorPoint[],
      upper: [] as IndicatorPoint[],
      lower: [] as IndicatorPoint[],
    };
  }

  const mid: IndicatorPoint[] = [];
  const upper: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];

  for (let i = p - 1; i < bars.length; i++) {
    let sum = 0;
    let minC = Infinity;
    let maxC = -Infinity;
    let valid = true;
    for (let j = i - p + 1; j <= i; j++) {
      const c = bars[j]!.close;
      if (!Number.isFinite(c)) {
        valid = false;
        break;
      }
      sum += c;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }
    if (!valid) continue;

    const flat = minC === maxC;
    const mean = flat ? minC : sum / p;
    let sd = 0;
    if (!flat) {
      let variance = 0;
      for (let j = i - p + 1; j <= i; j++) {
        const d = bars[j]!.close - mean;
        variance += d * d;
      }
      sd = Math.sqrt(Math.max(0, variance / p));
    }
    const t = bars[i]!.time;
    mid.push({ time: t, value: mean });
    upper.push({ time: t, value: mean + mult * sd });
    lower.push({ time: t, value: mean - mult * sd });
  }
  return { mid, upper, lower };
}

/** VWAP from bar `anchorIndex` through the end of the series. */
export function anchoredVwap(bars: Bar[], anchorIndex = 0): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  if (!bars.length) return out;
  const rawIdx = Number.isFinite(anchorIndex) ? Math.floor(anchorIndex) : 0;
  const start = Math.max(0, Math.min(bars.length - 1, rawIdx));
  let cumPV = 0;
  let cumV = 0;
  for (let i = start; i < bars.length; i++) {
    const b = bars[i]!;
    const vol = b.volume;
    const tp = typicalPrice(b);
    if (Number.isFinite(vol) && vol > 0 && Number.isFinite(tp)) {
      cumPV += tp * vol;
      cumV += vol;
    }
    if (cumV > 0) out.push({ time: b.time, value: cumPV / cumV });
  }
  return out;
}

/** Session VWAP — anchored at the first bar. */
export function vwap(bars: Bar[]): IndicatorPoint[] {
  return anchoredVwap(bars, 0);
}

/** Average True Range (Wilder). */
export function atr(bars: Bar[], period = 14): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p + 1) return out;

  const tr: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const h = bars[i]!.high;
    const l = bars[i]!.low;
    const pc = bars[i - 1]!.close;
    const v = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    tr.push(Number.isFinite(v) ? Math.max(0, v) : 0);
  }
  const smooth = wilderSmooth(tr, p);
  for (let j = 0; j < smooth.length; j++) {
    out.push({ time: bars[p + j]!.time, value: smooth[j]! });
  }
  return out;
}

export function donchian(bars: Bar[], period = 20) {
  const upper: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];
  const mid: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p) return { upper, mid, lower };

  for (let i = p - 1; i < bars.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - p + 1; j <= i; j++) {
      const bh = bars[j]!.high;
      const bl = bars[j]!.low;
      if (Number.isFinite(bh)) hi = Math.max(hi, bh);
      if (Number.isFinite(bl)) lo = Math.min(lo, bl);
    }
    if (!Number.isFinite(hi) || !Number.isFinite(lo)) continue;
    const t = bars[i]!.time;
    upper.push({ time: t, value: hi });
    lower.push({ time: t, value: lo });
    mid.push({ time: t, value: (hi + lo) / 2 });
  }
  return { upper, mid, lower };
}

export function keltner(bars: Bar[], period = 20, atrPeriod = 10, mult = 1.5) {
  const empty = {
    mid: [] as IndicatorPoint[],
    upper: [] as IndicatorPoint[],
    lower: [] as IndicatorPoint[],
  };
  if (
    toValidPeriod(period) == null ||
    toValidPeriod(atrPeriod) == null ||
    !Number.isFinite(mult) ||
    mult < 0
  ) {
    return empty;
  }
  const mid = ema(bars, period);
  const atrLine = atr(bars, atrPeriod);
  const atrMap = new Map(atrLine.map((p) => [p.time, p.value]));
  const upper: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];
  for (const m of mid) {
    const a = atrMap.get(m.time);
    if (a == null || !Number.isFinite(a)) continue;
    upper.push({ time: m.time, value: m.value + mult * a });
    lower.push({ time: m.time, value: m.value - mult * a });
  }
  return { mid, upper, lower };
}
