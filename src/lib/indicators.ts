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
