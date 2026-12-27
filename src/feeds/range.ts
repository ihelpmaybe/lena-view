import type { UTCTimestamp } from "../chart/canvasChart";
import type { Bar } from "../data/ohlc";

export function filterBarsByRange(bars: Bar[], from?: number, to?: number): Bar[] {
  const hasFrom = typeof from === "number" && Number.isFinite(from);
  const hasTo = typeof to === "number" && Number.isFinite(to);
  if (!hasFrom && !hasTo) return bars;
  if (hasFrom && hasTo && from > to) return [];
  return bars.filter((b) => {
    const t = b.time as number;
    if (hasFrom && t < from) return false;
    if (hasTo && t > to) return false;
    return true;
  });
}

export type RawBarJson = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

function parseRawBar(row: unknown, index: number): Bar {
  if (typeof row !== "object" || row === null || Array.isArray(row)) {
    throw new Error(`BarFeed: bars[${index}] is not an object`);
  }
  const r = row as Record<string, unknown>;
  const time = r.time;
  const open = r.open;
  const high = r.high;
  const low = r.low;
  const close = r.close;
  const rawVolume = r.volume === undefined ? 0 : r.volume;

  if (
    typeof time !== "number" ||
    !Number.isFinite(time) ||
    typeof open !== "number" ||
    !Number.isFinite(open) ||
    typeof high !== "number" ||
    !Number.isFinite(high) ||
    typeof low !== "number" ||
    !Number.isFinite(low) ||
    typeof close !== "number" ||
    !Number.isFinite(close) ||
    typeof rawVolume !== "number" ||
    !Number.isFinite(rawVolume)
  ) {
    throw new Error(`BarFeed: bars[${index}] contains non-finite OHLCV values`);
  }
  if (rawVolume < 0) {
    throw new Error(`BarFeed: bars[${index}] has negative volume`);
  }
  if (high < low || high < Math.max(open, close) || low > Math.min(open, close)) {
    throw new Error(`BarFeed: bars[${index}] violates OHLC high/low bounds`);
  }

  return {
    time: time as UTCTimestamp,
    open,
    high,
    low,
    close,
    volume: rawVolume,
  };
}

export function barsFromJson(rows: RawBarJson[]): Bar[] {
  const out: Bar[] = new Array(rows.length);
  let sorted = true;
  let prevTime = -Infinity;
  for (let i = 0; i < rows.length; i++) {
    const bar = parseRawBar(rows[i], i);
    const t = bar.time as number;
    if (t < prevTime) sorted = false;
    prevTime = t;
    out[i] = bar;
  }
  if (!sorted) {
    out.sort((a, b) => (a.time as number) - (b.time as number));
  }
  return out;
}

export function feedKey(symbol: string, interval: string): string {
  return `${symbol.trim().toUpperCase()}|${interval.trim()}`;
}
