/**
 * Dual desk pane crosshair sync — time-aligned link only (no layout OS).
 * Quad layout uses the same time-aligned link; see docs/desk-layout-crosshair.md.
 */
import type { UTCTimestamp } from "../chart/canvasChart";
import type { Bar } from "../data/ohlc";

export type DeskPaneId = "main" | "pane2" | "pane3" | "pane4";

export type LinkedCrosshair = {
  source: DeskPaneId;
  time: UTCTimestamp;
  logical?: number;
  price?: number;
  symbol?: string;
};

export type LinkedCrosshairPrice = { price: number; symbol: string };

/** Resolve a linked timestamp to the latest available bar without looking into the future. */
export function linkedCrosshairAtTime(
  bars: readonly Bar[],
  pulse: LinkedCrosshair,
  symbol: string,
): { time: UTCTimestamp; price: number } | null {
  const time = Number(pulse.time);
  if (!Number.isFinite(time)) return null;
  let lo = 0;
  let hi = bars.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (Number(bars[mid].time) <= time) lo = mid + 1;
    else hi = mid;
  }
  const bar = bars[lo - 1];
  if (!bar) return null;
  if (lo === bars.length && time > Number(bar.time) && bars.length > 1) {
    const interval = Number(bar.time) - Number(bars[bars.length - 2].time);
    if (interval > 0 && time - Number(bar.time) >= interval) return null;
  }
  const shared = pulse.symbol === symbol && typeof pulse.price === "number" && Number.isFinite(pulse.price);
  const price = shared ? pulse.price! : bar.close;
  return Number.isFinite(price) ? { time: bar.time, price } : null;
}

export function closePriceAtTime(bars: Bar[], time: number): number | null {
  if (!Number.isFinite(time)) return null;
  let best: Bar | null = null;
  for (const bar of bars) {
    const t = Number(bar.time);
    if (!Number.isFinite(t)) continue;
    if (t === time) return bar.close;
    if (t <= time) best = bar;
    if (t > time) break;
  }
  return best?.close ?? null;
}