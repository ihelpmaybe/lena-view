import type { UTCTimestamp } from "lightweight-charts";

export type Bar = {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

function hash(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Deterministic seed so symbol+interval switches are obvious and stable. */
export function seriesSeed(symbol: string, interval: string, seedPrice: number) {
  let h = seedPrice * 1000;
  for (let i = 0; i < symbol.length; i++) h += symbol.charCodeAt(i) * (i + 3);
  for (let i = 0; i < interval.length; i++) h += interval.charCodeAt(i) * (i + 11);
  return h;
}

export function barsForInterval(interval: string): { count: number; stepSec: number; visible: number } {
  const stepSec = intervalToSeconds(interval);
  // Enough history, but default viewport shows a readable chunk that CHANGES by TF
  if (stepSec <= 60) return { count: 800, stepSec, visible: 120 };
  if (stepSec <= 900) return { count: 700, stepSec, visible: 100 };
  if (stepSec <= 3600) return { count: 600, stepSec, visible: 80 };
  if (stepSec <= 14400) return { count: 500, stepSec, visible: 60 };
  if (stepSec <= 86400) return { count: 420, stepSec, visible: 90 };
  if (stepSec <= 604800) return { count: 260, stepSec, visible: 52 };
  return { count: 180, stepSec, visible: 36 };
}

export function generateBars(
  seedPrice: number,
  count = 500,
  stepSec = 3600,
  salt = 0,
): Bar[] {
  const now = Math.floor(Date.now() / 1000);
  const aligned = now - (now % Math.max(stepSec, 1));
  const bars: Bar[] = [];
  let price = seedPrice * (0.92 + hash(salt + 1) * 0.16);

  // Wider swings on higher TFs so interval changes are obvious
  const volScale = Math.min(0.04, 0.004 + Math.log10(stepSec + 10) * 0.006);

  for (let i = count; i >= 0; i--) {
    const t = (aligned - i * stepSec) as UTCTimestamp;
    const drift = (hash(i + salt + seedPrice) - 0.48) * price * volScale;
    const shock = (hash(i * 7.1 + salt) - 0.5) * price * volScale * 1.4;
    const open = price;
    const close = Math.max(seedPrice * 0.02, open + drift + shock);
    const wick = Math.abs(shock) * (0.5 + hash(i * 3.3 + salt));
    const high = Math.max(open, close) + wick;
    const low = Math.min(open, close) - wick * (0.55 + hash(i * 1.7) * 0.45);
    const volume = Math.floor(
      500 + hash(i * 9.9 + salt) * (8000 + stepSec / 10) + Math.abs(close - open) * 2000,
    );
    bars.push({ time: t, open, high, low, close, volume });
    price = close;
  }
  return bars;
}

export function toHeikinAshi(bars: Bar[]): Bar[] {
  const out: Bar[] = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const prev = out[i - 1];
    const close = (b.open + b.high + b.low + b.close) / 4;
    const open = prev ? (prev.open + prev.close) / 2 : (b.open + b.close) / 2;
    const high = Math.max(b.high, open, close);
    const low = Math.min(b.low, open, close);
    out.push({ time: b.time, open, high, low, close, volume: b.volume });
  }
  return out;
}

export function intervalToSeconds(id: string): number {
  const map: Record<string, number> = {
    "1s": 1,
    "5s": 5,
    "15s": 15,
    "30s": 30,
    "1m": 60,
    "3m": 180,
    "5m": 300,
    "15m": 900,
    "30m": 1800,
    "45m": 2700,
    "1H": 3600,
    "2H": 7200,
    "3H": 10800,
    "4H": 14400,
    "1D": 86400,
    "1W": 604800,
    "1M": 2592000,
    "3M": 7776000,
    "6M": 15552000,
    "12M": 31536000,
  };
  return map[id] ?? 3600;
}
