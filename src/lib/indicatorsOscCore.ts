import type { Bar } from "../data/ohlc";
import { ema, toValidPeriod, type IndicatorPoint } from "./indicatorsCore.ts";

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
  const byTime = new Map<Bar["time"], number>(eFast.map((x) => [x.time, x.value]));
  const line: IndicatorPoint[] = [];
  for (const s of eSlow) {
    const f = byTime.get(s.time);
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
  const sigMap = new Map<Bar["time"], number>(sig.map((x) => [x.time, x.value]));
  const hist: { time: Bar["time"]; value: number; color: string }[] = [];
  for (const m of line) {
    const s = sigMap.get(m.time);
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
