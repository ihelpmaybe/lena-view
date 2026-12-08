import type { UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";

export function filterBarsByRange(bars: Bar[], from?: number, to?: number): Bar[] {
  if (from == null && to == null) return bars;
  return bars.filter((b) => {
    const t = b.time as number;
    if (from != null && t < from) return false;
    if (to != null && t > to) return false;
    return true;
  });
}

export type RawBarJson = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export function barsFromJson(rows: RawBarJson[]): Bar[] {
  return rows.map((r) => ({
    time: r.time as UTCTimestamp,
    open: r.open,
    high: r.high,
    low: r.low,
    close: r.close,
    volume: r.volume,
  }));
}

export function feedKey(symbol: string, interval: string): string {
  return `${symbol.trim().toUpperCase()}|${interval}`;
}