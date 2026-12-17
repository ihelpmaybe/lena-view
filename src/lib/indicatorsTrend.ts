import type { Bar } from "../data/ohlc";
import {
  atr,
  toValidPeriod,
  wilderSmooth,
  type IndicatorPoint,
} from "./indicatorsCore.ts";

/** ADX / +DI / -DI (Wilder DMI). */
export function adx(bars: Bar[], period = 14) {
  const empty = {
    adx: [] as IndicatorPoint[],
    plusDi: [] as IndicatorPoint[],
    minusDi: [] as IndicatorPoint[],
  };
  const p = toValidPeriod(period);
  if (p == null || bars.length < p * 2) return empty;

  const plusDm: number[] = [];
  const minusDm: number[] = [];
  const tr: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const cur = bars[i]!;
    const prev = bars[i - 1]!;
    const up = cur.high - prev.high;
    const down = prev.low - cur.low;
    plusDm.push(Number.isFinite(up) && Number.isFinite(down) && up > down && up > 0 ? up : 0);
    minusDm.push(Number.isFinite(up) && Number.isFinite(down) && down > up && down > 0 ? down : 0);
    const trv = Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close));
    tr.push(Number.isFinite(trv) ? Math.max(0, trv) : 0);
  }

  const smTr = wilderSmooth(tr, p);
  const smPlus = wilderSmooth(plusDm, p);
  const smMinus = wilderSmooth(minusDm, p);
  const n = Math.min(smTr.length, smPlus.length, smMinus.length);
  const dx: number[] = [];
  for (let j = 0; j < n; j++) {
    const trv = smTr[j]!;
    const pDi = trv > 0 ? (100 * smPlus[j]!) / trv : 0;
    const mDi = trv > 0 ? (100 * smMinus[j]!) / trv : 0;
    const barIdx = p + j;
    const sum = pDi + mDi;
    dx.push(sum > 0 ? (100 * Math.abs(pDi - mDi)) / sum : 0);
    empty.plusDi.push({ time: bars[barIdx]!.time, value: pDi });
    empty.minusDi.push({ time: bars[barIdx]!.time, value: mDi });
  }

  const smDx = wilderSmooth(dx, p);
  for (let k = 0; k < smDx.length; k++) {
    const barIdx = p + p - 1 + k;
    if (barIdx >= bars.length) break;
    empty.adx.push({ time: bars[barIdx]!.time, value: smDx[k]! });
  }
  return empty;
}

export function parabolicSar(bars: Bar[], step = 0.02, max = 0.2): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  if (
    bars.length < 2 ||
    !Number.isFinite(step) ||
    step <= 0 ||
    !Number.isFinite(max) ||
    max <= 0
  ) {
    return out;
  }
  const b0 = bars[0]!;
  const b1 = bars[1]!;
  if (![b0.high, b0.low, b0.close, b1.close].every(Number.isFinite)) return out;

  const initAf = Math.min(step, max);
  let bull = b1.close >= b0.close;
  let af = initAf;
  let ep = bull ? b0.high : b0.low;
  let sar = bull ? b0.low : b0.high;
  out.push({ time: b0.time, value: sar });

  for (let i = 1; i < bars.length; i++) {
    const b = bars[i]!;
    if (!Number.isFinite(b.high) || !Number.isFinite(b.low)) {
      out.push({ time: b.time, value: sar });
      continue;
    }
    sar = sar + af * (ep - sar);
    const prev1 = bars[i - 1]!;
    const prev2 = i > 1 ? bars[i - 2]! : prev1;
    if (bull) {
      let capLow = sar;
      if (Number.isFinite(prev1.low)) capLow = Math.min(capLow, prev1.low);
      if (Number.isFinite(prev2.low)) capLow = Math.min(capLow, prev2.low);
      sar = capLow;
      if (b.low < sar) {
        bull = false;
        sar = Math.max(ep, b.high);
        ep = b.low;
        af = initAf;
      } else if (b.high > ep) {
        ep = b.high;
        af = Math.min(max, af + step);
      }
    } else {
      let capHigh = sar;
      if (Number.isFinite(prev1.high)) capHigh = Math.max(capHigh, prev1.high);
      if (Number.isFinite(prev2.high)) capHigh = Math.max(capHigh, prev2.high);
      sar = capHigh;
      if (b.high > sar) {
        bull = true;
        sar = Math.min(ep, b.low);
        ep = b.high;
        af = initAf;
      } else if (b.low < ep) {
        ep = b.low;
        af = Math.min(max, af + step);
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
  const tenkan: IndicatorPoint[] = [];
  const kijun: IndicatorPoint[] = [];
  const spanA: IndicatorPoint[] = [];
  const spanB: IndicatorPoint[] = [];
  const chikou: IndicatorPoint[] = [];

  const tp = toValidPeriod(tenkanPeriod);
  const kp = toValidPeriod(kijunPeriod);
  const sp = toValidPeriod(senkouBPeriod);
  const disp =
    Number.isFinite(displacement) && Math.floor(displacement) >= 0
      ? Math.floor(displacement)
      : null;
  if (tp == null || kp == null || sp == null || disp == null || !bars.length) {
    return { tenkan, kijun, spanA, spanB, chikou };
  }

  const midline = (period: number, i: number): number | null => {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      const bh = bars[j]!.high;
      const bl = bars[j]!.low;
      if (Number.isFinite(bh)) hi = Math.max(hi, bh);
      if (Number.isFinite(bl)) lo = Math.min(lo, bl);
    }
    return Number.isFinite(hi) && Number.isFinite(lo) ? (hi + lo) / 2 : null;
  };

  for (let i = 0; i < bars.length; i++) {
    const t = bars[i]!.time;
    if (i >= tp - 1) {
      const v = midline(tp, i);
      if (v != null) tenkan.push({ time: t, value: v });
    }
    if (i >= kp - 1) {
      const v = midline(kp, i);
      if (v != null) kijun.push({ time: t, value: v });
    }
    if (i >= Math.max(tp, kp) - 1) {
      const tk = midline(tp, i);
      const kj = midline(kp, i);
      const fwd = i + disp;
      if (tk != null && kj != null && fwd < bars.length) {
        spanA.push({ time: bars[fwd]!.time, value: (tk + kj) / 2 });
      }
    }
    if (i >= sp - 1) {
      const fwd = i + disp;
      if (fwd < bars.length) {
        const v = midline(sp, i);
        if (v != null) spanB.push({ time: bars[fwd]!.time, value: v });
      }
    }
    if (i >= disp && Number.isFinite(bars[i]!.close)) {
      chikou.push({ time: bars[i - disp]!.time, value: bars[i]!.close });
    }
  }
  return { tenkan, kijun, spanA, spanB, chikou };
}

export function supertrend(bars: Bar[], period = 10, mult = 3) {
  const line: IndicatorPoint[] = [];
  const dir: IndicatorPoint[] = [];
  const p = toValidPeriod(period);
  if (p == null || !Number.isFinite(mult) || mult < 0) return { line, dir };

  const atrLine = atr(bars, p);
  const atrMap = new Map(atrLine.map((pt) => [pt.time, pt.value]));
  let prevUpper = NaN;
  let prevLower = NaN;
  let prevClose = NaN;
  let trend = 1;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    const a = atrMap.get(b.time);
    if (a == null || !Number.isFinite(a)) continue;
    if (!Number.isFinite(b.high) || !Number.isFinite(b.low) || !Number.isFinite(b.close)) continue;
    const mid = (b.high + b.low) / 2;
    let upper = mid + mult * a;
    let lower = mid - mult * a;
    if (!Number.isNaN(prevLower) && Number.isFinite(prevClose) && prevClose >= prevLower) {
      lower = Math.max(lower, prevLower);
    }
    if (!Number.isNaN(prevUpper) && Number.isFinite(prevClose) && prevClose <= prevUpper) {
      upper = Math.min(upper, prevUpper);
    }
    if (Number.isNaN(prevUpper)) {
      trend = b.close < lower ? -1 : 1;
    } else if (trend === 1 && b.close < lower) {
      trend = -1;
    } else if (trend === -1 && b.close > upper) {
      trend = 1;
    }
    const value = trend === 1 ? lower : upper;
    line.push({ time: b.time, value });
    dir.push({ time: b.time, value: trend });
    prevUpper = upper;
    prevLower = lower;
    prevClose = b.close;
  }
  return { line, dir };
}

/** Classic floor pivots from prior bar (daily when bars are daily; else prior candle). */
export function pivotPointsClassic(bars: Bar[]) {
  const pp: IndicatorPoint[] = [];
  const r1: IndicatorPoint[] = [];
  const s1: IndicatorPoint[] = [];
  const r2: IndicatorPoint[] = [];
  const s2: IndicatorPoint[] = [];
  for (let i = 1; i < bars.length; i++) {
    const prev = bars[i - 1]!;
    if (!Number.isFinite(prev.high) || !Number.isFinite(prev.low) || !Number.isFinite(prev.close)) {
      continue;
    }
    const hi = Math.max(prev.high, prev.low, prev.close);
    const lo = Math.min(prev.high, prev.low, prev.close);
    const p = (hi + lo + prev.close) / 3;
    const t = bars[i]!.time;
    pp.push({ time: t, value: p });
    r1.push({ time: t, value: 2 * p - lo });
    s1.push({ time: t, value: 2 * p - hi });
    r2.push({ time: t, value: p + (hi - lo) });
    s2.push({ time: t, value: p - (hi - lo) });
  }
  return { pp, r1, s1, r2, s2 };
}
