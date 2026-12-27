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
};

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