import type { Bar } from "../data/ohlc";

export function sma(bars: Bar[], period: number) {
  const out: { time: Bar["time"]; value: number }[] = [];
  let sum = 0;
  for (let i = 0; i < bars.length; i++) {
    sum += bars[i].close;
    if (i >= period) sum -= bars[i - period].close;
    if (i >= period - 1) out.push({ time: bars[i].time, value: sum / period });
  }
  return out;
}

export function ema(bars: Bar[], period: number) {
  const k = 2 / (period + 1);
  const out: { time: Bar["time"]; value: number }[] = [];
  let prev = bars[0]?.close ?? 0;
  bars.forEach((b, i) => {
    const v = i === 0 ? b.close : b.close * k + prev * (1 - k);
    prev = v;
    if (i >= period - 1) out.push({ time: b.time, value: v });
  });
  return out;
}

export function rsi(bars: Bar[], period = 14) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < period + 1) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const d = bars[i].close - bars[i - 1].close;
    if (d >= 0) avgGain += d;
    else avgLoss -= d;
  }
  avgGain /= period;
  avgLoss /= period;
  out.push({
    time: bars[period].time,
    value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
  });
  for (let i = period + 1; i < bars.length; i++) {
    const d = bars[i].close - bars[i - 1].close;
    const gain = d > 0 ? d : 0;
    const loss = d < 0 ? -d : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out.push({
      time: bars[i].time,
      value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
    });
  }
  return out;
}

export function macd(bars: Bar[], fast = 12, slow = 26, signal = 9) {
  const eFast = ema(bars, fast);
  const eSlow = ema(bars, slow);
  const byTime = new Map(eFast.map((x) => [x.time as number, x.value]));
  const line: { time: Bar["time"]; value: number }[] = [];
  for (const s of eSlow) {
    const f = byTime.get(s.time as number);
    if (f == null) continue;
    line.push({ time: s.time, value: f - s.value });
  }
  const fakeBars = line.map((x) => ({
    time: x.time,
    open: x.value,
    high: x.value,
    low: x.value,
    close: x.value,
    volume: 0,
  }));
  const sig = ema(fakeBars, signal);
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

export function bollinger(bars: Bar[], period = 20, mult = 2) {
  const mid = sma(bars, period);
  const upper: { time: Bar["time"]; value: number }[] = [];
  const lower: { time: Bar["time"]; value: number }[] = [];
  for (let i = period - 1; i < bars.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += bars[j].close;
    const mean = sum / period;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const d = bars[j].close - mean;
      variance += d * d;
    }
    const sd = Math.sqrt(variance / period);
    const t = bars[i].time;
    upper.push({ time: t, value: mean + mult * sd });
    lower.push({ time: t, value: mean - mult * sd });
  }
  return { mid, upper, lower };
}

/** Classic Stochastic: %K over highs/lows, %D = SMA of %K. */
export function stochastic(bars: Bar[], kPeriod = 14, dPeriod = 3) {
  const k: { time: Bar["time"]; value: number }[] = [];
  const d: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < kPeriod || dPeriod < 1) return { k, d };

  const kRaw: { time: Bar["time"]; value: number }[] = [];
  for (let i = kPeriod - 1; i < bars.length; i++) {
    let low = bars[i].low;
    let high = bars[i].high;
    for (let j = i - kPeriod + 1; j < i; j++) {
      low = Math.min(low, bars[j].low);
      high = Math.max(high, bars[j].high);
    }
    const close = bars[i].close;
    const v = high === low ? 50 : (100 * (close - low)) / (high - low);
    kRaw.push({ time: bars[i].time, value: v });
  }
  k.push(...kRaw);

  for (let i = dPeriod - 1; i < kRaw.length; i++) {
    let sum = 0;
    for (let j = i - dPeriod + 1; j <= i; j++) sum += kRaw[j].value;
    d.push({ time: kRaw[i].time, value: sum / dPeriod });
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
  const rsiLine = rsi(bars, rsiPeriod);
  if (rsiLine.length < stochPeriod) return { k: [], d: [] };

  const fakeBars: Bar[] = rsiLine.map((x) => ({
    time: x.time,
    open: x.value,
    high: x.value,
    low: x.value,
    close: x.value,
    volume: 0,
  }));
  return stochastic(fakeBars, stochPeriod, dPeriod);
}

/** Typical price for volume-weighted calcs (HLC/3). */
export function typicalPrice(b: Bar): number {
  return (b.high + b.low + b.close) / 3;
}

/** VWAP from bar `anchorIndex` through the end of the series. */
export function anchoredVwap(bars: Bar[], anchorIndex = 0) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (!bars.length) return out;
  const start = Math.max(0, Math.min(bars.length - 1, Math.floor(anchorIndex)));
  let cumPV = 0;
  let cumV = 0;
  for (let i = start; i < bars.length; i++) {
    const vol = bars[i].volume;
    if (vol > 0) {
      cumPV += typicalPrice(bars[i]) * vol;
      cumV += vol;
    }
    if (cumV > 0) out.push({ time: bars[i].time, value: cumPV / cumV });
  }
  return out;
}

/** Session VWAP — anchored at the first bar. */
export function vwap(bars: Bar[]) {
  return anchoredVwap(bars, 0);
}

/** Wilder smoothing (RMA): first value = SMA of first `period` samples, then RMA. */
function wilderSmooth(samples: number[], period: number): number[] {
  const out: number[] = [];
  if (samples.length < period || period < 1) return out;
  let sum = 0;
  for (let i = 0; i < period; i++) sum += samples[i];
  let prev = sum / period;
  out.push(prev);
  for (let i = period; i < samples.length; i++) {
    prev = (prev * (period - 1) + samples[i]) / period;
    out.push(prev);
  }
  return out;
}

/** Average True Range (Wilder). */
export function atr(bars: Bar[], period = 14) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < period + 1) return out;
  const tr: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const h = bars[i].high;
    const l = bars[i].low;
    const pc = bars[i - 1].close;
    tr.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  const smooth = wilderSmooth(tr, period);
  for (let j = 0; j < smooth.length; j++) {
    out.push({ time: bars[period + j].time, value: smooth[j] });
  }
  return out;
}

/** ADX / +DI / -DI (Wilder DMI). */
export function adx(bars: Bar[], period = 14) {
  const empty = {
    adx: [] as { time: Bar["time"]; value: number }[],
    plusDi: [] as { time: Bar["time"]; value: number }[],
    minusDi: [] as { time: Bar["time"]; value: number }[],
  };
  if (bars.length < period * 2) return empty;

  const plusDm: number[] = [];
  const minusDm: number[] = [];
  const tr: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const up = bars[i].high - bars[i - 1].high;
    const down = bars[i - 1].low - bars[i].low;
    plusDm.push(up > down && up > 0 ? up : 0);
    minusDm.push(down > up && down > 0 ? down : 0);
    const h = bars[i].high;
    const l = bars[i].low;
    const pc = bars[i - 1].close;
    tr.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }

  const smTr = wilderSmooth(tr, period);
  const smPlus = wilderSmooth(plusDm, period);
  const smMinus = wilderSmooth(minusDm, period);
  const n = Math.min(smTr.length, smPlus.length, smMinus.length);
  const dx: number[] = [];
  for (let j = 0; j < n; j++) {
    const trv = smTr[j];
    const pDi = trv === 0 ? 0 : (100 * smPlus[j]) / trv;
    const mDi = trv === 0 ? 0 : (100 * smMinus[j]) / trv;
    const barIdx = period + j;
    const sum = pDi + mDi;
    dx.push(sum === 0 ? 0 : (100 * Math.abs(pDi - mDi)) / sum);
    empty.plusDi.push({ time: bars[barIdx].time, value: pDi });
    empty.minusDi.push({ time: bars[barIdx].time, value: mDi });
  }

  const smDx = wilderSmooth(dx, period);
  for (let k = 0; k < smDx.length; k++) {
    const barIdx = period + period - 1 + k;
    if (barIdx >= bars.length) break;
    empty.adx.push({ time: bars[barIdx].time, value: smDx[k] });
  }
  return empty;
}

/** Commodity Channel Index. */
export function cci(bars: Bar[], period = 20) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < period) return out;
  const tp = bars.map(typicalPrice);
  for (let i = period - 1; i < bars.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += tp[j];
    const mean = sum / period;
    let devSum = 0;
    for (let j = i - period + 1; j <= i; j++) devSum += Math.abs(tp[j] - mean);
    const md = devSum / period;
    const v = md === 0 ? 0 : (tp[i] - mean) / (0.015 * md);
    out.push({ time: bars[i].time, value: v });
  }
  return out;
}

/** On-Balance Volume. */
export function obv(bars: Bar[]) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (!bars.length) return out;
  let cum = 0;
  out.push({ time: bars[0].time, value: 0 });
  for (let i = 1; i < bars.length; i++) {
    const c = bars[i].close;
    const prev = bars[i - 1].close;
    if (c > prev) cum += bars[i].volume;
    else if (c < prev) cum -= bars[i].volume;
    out.push({ time: bars[i].time, value: cum });
  }
  return out;
}

/** Bill Williams median price (HL/2). */
function medianPrice(b: Bar): number {
  return (b.high + b.low) / 2;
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
export function williamsR(bars: Bar[], period = 14) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < period) return out;
  for (let i = period - 1; i < bars.length; i++) {
    let high = bars[i].high;
    let low = bars[i].low;
    for (let j = i - period + 1; j <= i; j++) {
      high = Math.max(high, bars[j].high);
      low = Math.min(low, bars[j].low);
    }
    const close = bars[i].close;
    const v = high === low ? -50 : (-100 * (high - close)) / (high - low);
    out.push({ time: bars[i].time, value: v });
  }
  return out;
}

/** Ehlers Fisher Transform on HL/2. */
export function fisherTransform(bars: Bar[], period = 9) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < period) return out;
  let value0 = 0;
  let fish = 0;
  for (let i = period - 1; i < bars.length; i++) {
    let high = bars[i].high;
    let low = bars[i].low;
    for (let j = i - period + 1; j <= i; j++) {
      high = Math.max(high, bars[j].high);
      low = Math.min(low, bars[j].low);
    }
    const mid = medianPrice(bars[i]);
    let norm = high === low ? 0 : 2 * ((mid - low) / (high - low) - 0.5);
    norm = Math.max(-0.999, Math.min(0.999, norm));
    value0 = 0.33 * norm + 0.67 * value0;
    value0 = Math.max(-0.999, Math.min(0.999, value0));
    fish = 0.5 * Math.log((1 + value0) / (1 - value0)) + 0.5 * fish;
    out.push({ time: bars[i].time, value: fish });
  }
  return out;
}

/** Money Flow Index (volume-weighted RSI on typical price). */
export function mfi(bars: Bar[], period = 14) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < period + 1) return out;
  const tp = bars.map(typicalPrice);
  const mf = tp.map((t, i) => t * bars[i].volume);
  for (let i = period; i < bars.length; i++) {
    let pos = 0;
    let neg = 0;
    for (let j = i - period + 1; j <= i; j++) {
      if (tp[j] > tp[j - 1]) pos += mf[j];
      else if (tp[j] < tp[j - 1]) neg += mf[j];
    }
    out.push({
      time: bars[i].time,
      value: neg === 0 ? 100 : 100 - 100 / (1 + pos / neg),
    });
  }
  return out;
}

export function donchian(bars: Bar[], period = 20) {
  const upper: { time: Bar["time"]; value: number }[] = [];
  const lower: { time: Bar["time"]; value: number }[] = [];
  const mid: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < period) return { upper, mid, lower };
  for (let i = period - 1; i < bars.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      hi = Math.max(hi, bars[j].high);
      lo = Math.min(lo, bars[j].low);
    }
    const t = bars[i].time;
    upper.push({ time: t, value: hi });
    lower.push({ time: t, value: lo });
    mid.push({ time: t, value: (hi + lo) / 2 });
  }
  return { upper, mid, lower };
}

export function keltner(bars: Bar[], period = 20, atrPeriod = 10, mult = 1.5) {
  const mid = ema(bars, period);
  const atrLine = atr(bars, atrPeriod);
  const atrMap = new Map(atrLine.map((p) => [p.time, p.value]));
  const upper: { time: Bar["time"]; value: number }[] = [];
  const lower: { time: Bar["time"]; value: number }[] = [];
  for (const m of mid) {
    const a = atrMap.get(m.time);
    if (a == null) continue;
    upper.push({ time: m.time, value: m.value + mult * a });
    lower.push({ time: m.time, value: m.value - mult * a });
  }
  return { mid, upper, lower };
}

export function parabolicSar(bars: Bar[], step = 0.02, max = 0.2) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < 2) return out;
  let bull = bars[1].close >= bars[0].close;
  let af = step;
  let ep = bull ? bars[0].high : bars[0].low;
  let sar = bull ? bars[0].low : bars[0].high;
  out.push({ time: bars[0].time, value: sar });
  for (let i = 1; i < bars.length; i++) {
    const b = bars[i];
    sar = sar + af * (ep - sar);
    if (bull) {
      sar = Math.min(sar, bars[i - 1].low, i > 1 ? bars[i - 2].low : bars[i - 1].low);
      if (b.low < sar) {
        bull = false;
        sar = ep;
        ep = b.low;
        af = step;
      } else {
        if (b.high > ep) {
          ep = b.high;
          af = Math.min(max, af + step);
        }
      }
    } else {
      sar = Math.max(sar, bars[i - 1].high, i > 1 ? bars[i - 2].high : bars[i - 1].high);
      if (b.high > sar) {
        bull = true;
        sar = ep;
        ep = b.high;
        af = step;
      } else {
        if (b.low < ep) {
          ep = b.low;
          af = Math.min(max, af + step);
        }
      }
    }
    out.push({ time: b.time, value: sar });
  }
  return out;
}

export function ichimoku(
  bars: Bar[],
  tenkanPeriod = 9,
  kijunPeriod = 26,
  senkouBPeriod = 52,
  displacement = 26,
) {
  const midline = (period: number, i: number) => {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      hi = Math.max(hi, bars[j].high);
      lo = Math.min(lo, bars[j].low);
    }
    return (hi + lo) / 2;
  };
  const tenkan: { time: Bar["time"]; value: number }[] = [];
  const kijun: { time: Bar["time"]; value: number }[] = [];
  const spanA: { time: Bar["time"]; value: number }[] = [];
  const spanB: { time: Bar["time"]; value: number }[] = [];
  const chikou: { time: Bar["time"]; value: number }[] = [];
  const disp = Math.max(1, displacement);
  for (let i = 0; i < bars.length; i++) {
    const t = bars[i].time;
    if (i >= tenkanPeriod - 1) tenkan.push({ time: t, value: midline(tenkanPeriod, i) });
    if (i >= kijunPeriod - 1) kijun.push({ time: t, value: midline(kijunPeriod, i) });
    if (i >= Math.max(tenkanPeriod, kijunPeriod) - 1) {
      const tk = midline(tenkanPeriod, i);
      const kj = midline(kijunPeriod, i);
      const fwd = i + disp;
      if (fwd < bars.length) {
        spanA.push({ time: bars[fwd].time, value: (tk + kj) / 2 });
      }
    }
    if (i >= senkouBPeriod - 1) {
      const fwd = i + disp;
      if (fwd < bars.length) {
        spanB.push({ time: bars[fwd].time, value: midline(senkouBPeriod, i) });
      }
    }
    if (i >= disp) {
      chikou.push({ time: bars[i - disp].time, value: bars[i].close });
    }
  }
  return { tenkan, kijun, spanA, spanB, chikou };
}

export function supertrend(bars: Bar[], period = 10, mult = 3) {
  const atrLine = atr(bars, period);
  const atrMap = new Map(atrLine.map((p) => [p.time, p.value]));
  const line: { time: Bar["time"]; value: number }[] = [];
  const dir: { time: Bar["time"]; value: number }[] = [];
  let prevUpper = NaN;
  let prevLower = NaN;
  let trend = 1;
  for (let i = 0; i < bars.length; i++) {
    const a = atrMap.get(bars[i].time);
    if (a == null) continue;
    const mid = (bars[i].high + bars[i].low) / 2;
    let upper = mid + mult * a;
    let lower = mid - mult * a;
    if (!Number.isNaN(prevLower) && bars[i - 1]?.close > prevLower) {
      lower = Math.max(lower, prevLower);
    }
    if (!Number.isNaN(prevUpper) && bars[i - 1]?.close < prevUpper) {
      upper = Math.min(upper, prevUpper);
    }
    if (!Number.isNaN(prevUpper)) {
      if (trend === 1 && bars[i].close < lower) trend = -1;
      else if (trend === -1 && bars[i].close > upper) trend = 1;
    }
    const value = trend === 1 ? lower : upper;
    line.push({ time: bars[i].time, value });
    dir.push({ time: bars[i].time, value: trend });
    prevUpper = upper;
    prevLower = lower;
  }
  return { line, dir };
}

export function momentum(bars: Bar[], period = 10) {
  const out: { time: Bar["time"]; value: number }[] = [];
  for (let i = period; i < bars.length; i++) {
    out.push({
      time: bars[i].time,
      value: bars[i].close - bars[i - period].close,
    });
  }
  return out;
}

export function chaikinMoneyFlow(bars: Bar[], period = 20) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < period) return out;
  const mfv = bars.map((b) => {
    const range = b.high - b.low;
    const clv = range === 0 ? 0 : ((b.close - b.low) - (b.high - b.close)) / range;
    return clv * b.volume;
  });
  for (let i = period - 1; i < bars.length; i++) {
    let sumMfv = 0;
    let sumVol = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sumMfv += mfv[j];
      sumVol += bars[j].volume;
    }
    out.push({
      time: bars[i].time,
      value: sumVol === 0 ? 0 : sumMfv / sumVol,
    });
  }
  return out;
}

export function ultimateOscillator(bars: Bar[], p1 = 7, p2 = 14, p3 = 28) {
  const out: { time: Bar["time"]; value: number }[] = [];
  if (bars.length < p3 + 1) return out;
  const bp: number[] = [];
  const tr: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    const prevClose = i === 0 ? bars[i].close : bars[i - 1].close;
    const low = Math.min(bars[i].low, prevClose);
    const high = Math.max(bars[i].high, prevClose);
    bp.push(bars[i].close - low);
    tr.push(high - low);
  }
  const avg = (arr: number[], end: number, period: number) => {
    let s = 0;
    for (let j = end - period + 1; j <= end; j++) s += arr[j];
    return s;
  };
  for (let i = p3; i < bars.length; i++) {
    const a1 = avg(bp, i, p1) / Math.max(1e-12, avg(tr, i, p1));
    const a2 = avg(bp, i, p2) / Math.max(1e-12, avg(tr, i, p2));
    const a3 = avg(bp, i, p3) / Math.max(1e-12, avg(tr, i, p3));
    out.push({
      time: bars[i].time,
      value: 100 * ((4 * a1 + 2 * a2 + a3) / 7),
    });
  }
  return out;
}

/** Classic floor pivots from prior bar (daily when bars are daily; else prior candle). */
export function pivotPointsClassic(bars: Bar[]) {
  const pp: { time: Bar["time"]; value: number }[] = [];
  const r1: { time: Bar["time"]; value: number }[] = [];
  const s1: { time: Bar["time"]; value: number }[] = [];
  const r2: { time: Bar["time"]; value: number }[] = [];
  const s2: { time: Bar["time"]; value: number }[] = [];
  for (let i = 1; i < bars.length; i++) {
    const prev = bars[i - 1];
    const p = (prev.high + prev.low + prev.close) / 3;
    const t = bars[i].time;
    pp.push({ time: t, value: p });
    r1.push({ time: t, value: 2 * p - prev.low });
    s1.push({ time: t, value: 2 * p - prev.high });
    r2.push({ time: t, value: p + (prev.high - prev.low) });
    s2.push({ time: t, value: p - (prev.high - prev.low) });
  }
  return { pp, r1, s1, r2, s2 };
}
