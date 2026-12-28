import type { Bar } from "../data/ohlc";

type Point = { time: Bar["time"]; value: number };

function periodOf(period: number): number {
  return Number.isFinite(period) ? Math.max(2, Math.floor(period)) : 20;
}

/** Least-squares channel fitted to the most recent period of closing prices. */
export function linearRegressionChannel(bars: readonly Bar[], period = 100, multiplier = 2) {
  const window = bars.slice(-periodOf(period));
  const upper: Point[] = [];
  const mid: Point[] = [];
  const lower: Point[] = [];
  const n = window.length;
  if (n < 2) return { upper, mid, lower };
  const meanX = (n - 1) / 2;
  const meanY = window.reduce((sum, b) => sum + b.close, 0) / n;
  let numerator = 0;
  let denominator = 0;
  window.forEach((b, x) => {
    numerator += (x - meanX) * (b.close - meanY);
    denominator += (x - meanX) ** 2;
  });
  const slope = numerator / denominator;
  const intercept = meanY - slope * meanX;
  const deviation = Math.sqrt(
    window.reduce((sum, b, x) => sum + (b.close - (intercept + slope * x)) ** 2, 0) / n,
  );
  const width = deviation * (Number.isFinite(multiplier) && multiplier >= 0 ? multiplier : 2);
  window.forEach((b, x) => {
    const value = intercept + slope * x;
    mid.push({ time: b.time, value });
    upper.push({ time: b.time, value: value + width });
    lower.push({ time: b.time, value: value - width });
  });
  return { upper, mid, lower };
}

/** Aroon uses period + 1 bars; ties use the most recent extreme. */
export function aroon(bars: readonly Bar[], period = 14) {
  const p = Number.isFinite(period) ? Math.max(1, Math.floor(period)) : 14;
  const up: Point[] = [];
  const down: Point[] = [];
  for (let i = p; i < bars.length; i++) {
    let highIndex = i;
    let lowIndex = i;
    for (let j = i - 1; j >= i - p; j--) {
      if (bars[j]!.high > bars[highIndex]!.high) highIndex = j;
      if (bars[j]!.low < bars[lowIndex]!.low) lowIndex = j;
    }
    up.push({ time: bars[i]!.time, value: (100 * (p - (i - highIndex))) / p });
    down.push({ time: bars[i]!.time, value: (100 * (p - (i - lowIndex))) / p });
  }
  return { up, down };
}
