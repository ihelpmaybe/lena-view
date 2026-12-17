import type { Bar } from "../data/ohlc";
import {
  ema,
  medianPrice,
  sma,
  toValidPeriod,
  typicalPrice,
  type IndicatorPoint,
} from "./indicatorsCore.ts";

function rsiFromAvgs(avgGain: number, avgLoss: number): number {
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

export function rsi(bars: Bar[], period = 14): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p + 1) return out;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= p; i++) {
    const d = bars[i]!.close - bars[i - 1]!.close;
    if (!Number.isFinite(d)) continue;
    if (d >= 0) avgGain += d;
    else avgLoss -= d;
  }
  avgGain /= p;
  avgLoss /= p;
  out.push({ time: bars[p]!.time, value: rsiFromAvgs(avgGain, avgLoss) });

  for (let i = p + 1; i < bars.length; i++) {
    const d = bars[i]!.close - bars[i - 1]!.close;
    const gain = Number.isFinite(d) && d > 0 ? d : 0;
    const loss = Number.isFinite(d) && d < 0 ? -d : 0;
    avgGain = (avgGain * (p - 1) + gain) / p;
    avgLoss = (avgLoss * (p - 1) + loss) / p;
    out.push({ time: bars[i]!.time, value: rsiFromAvgs(avgGain, avgLoss) });
  }
  return out;
}

export function macd(bars: Bar[], fast = 12, slow = 26, signal = 9) {
  const empty = {
    macd: [] as IndicatorPoint[],
    signal: [] as IndicatorPoint[],
    hist: [] as { time: Bar["time"]; value: number; color: string }[],
  };
  const fp = toValidPeriod(fast);
  const sp = toValidPeriod(slow);
  const sigp = toValidPeriod(signal);
  if (fp == null || sp == null || sigp == null) return empty;

  const eFast = ema(bars, fp);
  const eSlow = ema(bars, sp);
  const byTime = new Map(eFast.map((x) => [x.time as number, x.value]));
  const line: IndicatorPoint[] = [];
  for (const s of eSlow) {
    const f = byTime.get(s.time as number);
    if (f == null || !Number.isFinite(f) || !Number.isFinite(s.value)) continue;
    line.push({ time: s.time, value: f - s.value });
  }
  const fakeBars: Bar[] = line.map((x) => ({
    time: x.time,
    open: x.value,
    high: x.value,
    low: x.value,
    close: x.value,
    volume: 0,
  }));
  const sig = ema(fakeBars, sigp);
  const sigMap = new Map(sig.map((x) => [x.time as number, x.value]));
  const hist: { time: Bar["time"]; value: number; color: string }[] = [];
  for (const m of line) {
    const s = sigMap.get(m.time as number);
    if (s == null) continue;
    const v = m.value - s;
    hist.push({
      time: m.time,
      value: v,
      color: v >= 0 ? "rgba(8,153,129,0.55)" : "rgba(242,54,69,0.55)",
    });
  }
  return { macd: line, signal: sig, hist };
}

/** Classic Stochastic: %K over highs/lows, %D = SMA of %K. */
export function stochastic(bars: Bar[], kPeriod = 14, dPeriod = 3) {
  const k: IndicatorPoint[] = [];
  const d: IndicatorPoint[] = [];
  const kp = toValidPeriod(kPeriod);
  const dp = toValidPeriod(dPeriod);
  if (kp == null || dp == null || bars.length < kp) return { k, d };

  const kRaw: IndicatorPoint[] = [];
  for (let i = kp - 1; i < bars.length; i++) {
    let low = Infinity;
    let high = -Infinity;
    for (let j = i - kp + 1; j <= i; j++) {
      const bj = bars[j]!;
      if (Number.isFinite(bj.low)) low = Math.min(low, bj.low);
      if (Number.isFinite(bj.high)) high = Math.max(high, bj.high);
    }
    const close = bars[i]!.close;
    if (!Number.isFinite(low) || !Number.isFinite(high) || !Number.isFinite(close)) continue;
    const range = high - low;
    const v = range <= 0 ? 50 : (100 * (close - low)) / range;
    kRaw.push({ time: bars[i]!.time, value: v });
  }
  k.push(...kRaw);

  for (let i = dp - 1; i < kRaw.length; i++) {
    let sum = 0;
    for (let j = i - dp + 1; j <= i; j++) sum += kRaw[j]!.value;
    d.push({ time: kRaw[i]!.time, value: sum / dp });
  }
  return { k, d };
}

/**
 * Stochastic RSI: stochastic oscillator applied to RSI (classic %K / %D pane).
 * `rsiPeriod` — RSI length; `stochPeriod` — lookback on RSI; `dPeriod` — %D SMA of %K.
 */
export function stochasticRsi(
  bars: Bar[],
  rsiPeriod = 14,
  stochPeriod = 14,
  dPeriod = 3,
) {
  const rp = toValidPeriod(rsiPeriod);
  const sp = toValidPeriod(stochPeriod);
  const dp = toValidPeriod(dPeriod);
  if (rp == null || sp == null || dp == null) {
    return { k: [] as IndicatorPoint[], d: [] as IndicatorPoint[] };
  }
  const rsiLine = rsi(bars, rp);
  if (rsiLine.length < sp) return { k: [] as IndicatorPoint[], d: [] as IndicatorPoint[] };

  const fakeBars: Bar[] = rsiLine.map((x) => ({
    time: x.time,
    open: x.value,
    high: x.value,
    low: x.value,
    close: x.value,
    volume: 0,
  }));
  return stochastic(fakeBars, sp, dp);
}

/** Commodity Channel Index. */
export function cci(bars: Bar[], period = 20): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p) return out;
  const tp = bars.map(typicalPrice);
  for (let i = p - 1; i < bars.length; i++) {
    let sum = 0;
    let valid = true;
    for (let j = i - p + 1; j <= i; j++) {
      if (!Number.isFinite(tp[j]!)) {
        valid = false;
        break;
      }
      sum += tp[j]!;
    }
    if (!valid) continue;
    const mean = sum / p;
    let devSum = 0;
    for (let j = i - p + 1; j <= i; j++) devSum += Math.abs(tp[j]! - mean);
    const md = devSum / p;
    const v = md > 0 ? (tp[i]! - mean) / (0.015 * md) : 0;
    out.push({ time: bars[i]!.time, value: v });
  }
  return out;
}

/** On-Balance Volume. */
export function obv(bars: Bar[]): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  if (!bars.length) return out;
  let cum = 0;
  out.push({ time: bars[0]!.time, value: 0 });
  for (let i = 1; i < bars.length; i++) {
    const c = bars[i]!.close;
    const prev = bars[i - 1]!.close;
    const vol = bars[i]!.volume;
    if (Number.isFinite(c) && Number.isFinite(prev) && Number.isFinite(vol)) {
      if (c > prev) cum += vol;
      else if (c < prev) cum -= vol;
    }
    out.push({ time: bars[i]!.time, value: cum });
  }
  return out;
}

/** Awesome Oscillator: SMA(5) − SMA(34) of median price (histogram values). */
export function awesomeOscillator(bars: Bar[]) {
  if (bars.length < 34) return [] as { time: Bar["time"]; value: number; color: string }[];
  const mpBars: Bar[] = bars.map((b) => {
    const m = medianPrice(b);
    return { time: b.time, open: m, high: m, low: m, close: m, volume: b.volume };
  });
  const fast = sma(mpBars, 5);
  const slow = sma(mpBars, 34);
  const slowMap = new Map(slow.map((x) => [x.time as number, x.value]));
  const hist: { time: Bar["time"]; value: number; color: string }[] = [];
  for (const f of fast) {
    const s = slowMap.get(f.time as number);
    if (s == null) continue;
    const v = f.value - s;
    hist.push({
      time: f.time,
      value: v,
      color: v >= 0 ? "rgba(8,153,129,0.65)" : "rgba(242,54,69,0.65)",
    });
  }
  return hist;
}

/** Williams %R — stochastic inverse on [−100, 0]. */
export function williamsR(bars: Bar[], period = 14): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p) return out;
  for (let i = p - 1; i < bars.length; i++) {
    let high = -Infinity;
    let low = Infinity;
    for (let j = i - p + 1; j <= i; j++) {
      const bj = bars[j]!;
      if (Number.isFinite(bj.high)) high = Math.max(high, bj.high);
      if (Number.isFinite(bj.low)) low = Math.min(low, bj.low);
    }
    const close = bars[i]!.close;
    if (!Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close)) continue;
    const range = high - low;
    const v = range <= 0 ? -50 : (-100 * (high - close)) / range;
    out.push({ time: bars[i]!.time, value: v });
  }
  return out;
}

/** Ehlers Fisher Transform on HL/2. */
export function fisherTransform(bars: Bar[], period = 9): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p) return out;
  let value0 = 0;
  let fish = 0;
  for (let i = p - 1; i < bars.length; i++) {
    let high = -Infinity;
    let low = Infinity;
    for (let j = i - p + 1; j <= i; j++) {
      const bj = bars[j]!;
      if (Number.isFinite(bj.high)) high = Math.max(high, bj.high);
      if (Number.isFinite(bj.low)) low = Math.min(low, bj.low);
    }
    const mid = medianPrice(bars[i]!);
    if (!Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(mid)) continue;
    const range = high - low;
    let norm = range <= 0 ? 0 : 2 * ((mid - low) / range - 0.5);
    norm = Math.max(-0.999, Math.min(0.999, norm));
    value0 = 0.33 * norm + 0.67 * value0;
    value0 = Math.max(-0.999, Math.min(0.999, value0));
    fish = 0.5 * Math.log((1 + value0) / (1 - value0)) + 0.5 * fish;
    out.push({ time: bars[i]!.time, value: fish });
  }
  return out;
}

/** Money Flow Index (volume-weighted RSI on typical price). */
export function mfi(bars: Bar[], period = 14): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p + 1) return out;
  const tp = bars.map(typicalPrice);
  const mf = tp.map((t, i) => {
    const v = bars[i]!.volume;
    return Number.isFinite(t) && Number.isFinite(v) && v > 0 ? t * v : 0;
  });
  for (let i = p; i < bars.length; i++) {
    let pos = 0;
    let neg = 0;
    for (let j = i - p + 1; j <= i; j++) {
      const curTp = tp[j]!;
      const prevTp = tp[j - 1]!;
      if (!Number.isFinite(curTp) || !Number.isFinite(prevTp)) continue;
      if (curTp > prevTp) pos += mf[j]!;
      else if (curTp < prevTp) neg += mf[j]!;
    }
    const val = neg === 0 ? (pos === 0 ? 50 : 100) : 100 - 100 / (1 + pos / neg);
    out.push({ time: bars[i]!.time, value: val });
  }
  return out;
}

export function momentum(bars: Bar[], period = 10): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length <= p) return out;
  for (let i = p; i < bars.length; i++) {
    const cur = bars[i]!.close;
    const prev = bars[i - p]!.close;
    if (!Number.isFinite(cur) || !Number.isFinite(prev)) continue;
    out.push({ time: bars[i]!.time, value: cur - prev });
  }
  return out;
}

export function chaikinMoneyFlow(bars: Bar[], period = 20): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || bars.length < p) return out;
  const mfv = bars.map((b) => {
    if (!Number.isFinite(b.high) || !Number.isFinite(b.low) || !Number.isFinite(b.close)) return 0;
    if (!Number.isFinite(b.volume) || b.volume <= 0) return 0;
    const range = b.high - b.low;
    const clv = range <= 0 ? 0 : ((b.close - b.low) - (b.high - b.close)) / range;
    return clv * b.volume;
  });
  for (let i = p - 1; i < bars.length; i++) {
    let sumMfv = 0;
    let sumVol = 0;
    for (let j = i - p + 1; j <= i; j++) {
      const v = bars[j]!.volume;
      if (Number.isFinite(v) && v > 0) {
        sumMfv += mfv[j]!;
        sumVol += v;
      }
    }
    out.push({ time: bars[i]!.time, value: sumVol > 0 ? sumMfv / sumVol : 0 });
  }
  return out;
}

export function ultimateOscillator(bars: Bar[], p1 = 7, p2 = 14, p3 = 28): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  const n1 = toValidPeriod(p1);
  const n2 = toValidPeriod(p2);
  const n3 = toValidPeriod(p3);
  if (n1 == null || n2 == null || n3 == null) return out;
  const maxP = Math.max(n1, n2, n3);
  if (bars.length < maxP + 1) return out;

  const bp: number[] = [];
  const tr: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    const prevClose = i === 0 ? b.close : bars[i - 1]!.close;
    const low = Math.min(b.low, prevClose);
    const high = Math.max(b.high, prevClose);
    const bVal = b.close - low;
    const tVal = high - low;
    bp.push(Number.isFinite(bVal) ? bVal : 0);
    tr.push(Number.isFinite(tVal) && tVal > 0 ? tVal : 0);
  }
  const sumRange = (arr: number[], end: number, period: number) => {
    let s = 0;
    for (let j = end - period + 1; j <= end; j++) s += arr[j]!;
    return s;
  };
  const ratio = (end: number, period: number) => {
    const trSum = sumRange(tr, end, period);
    return trSum > 0 ? sumRange(bp, end, period) / trSum : 0;
  };
  for (let i = maxP; i < bars.length; i++) {
    const a1 = ratio(i, n1);
    const a2 = ratio(i, n2);
    const a3 = ratio(i, n3);
    out.push({
      time: bars[i]!.time,
      value: 100 * ((4 * a1 + 2 * a2 + a3) / 7),
    });
  }
  return out;
}
