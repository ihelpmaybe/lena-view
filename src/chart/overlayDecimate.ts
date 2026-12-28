import type { Bar } from "../data/ohlc";
import type { Drawing } from "./types";

/** Bars-per-pixel below this → render every visible drawing. */
export const OVERLAY_DECIMATE_MIN_BARS_PER_PX = 2.75;
/** Heavy geometry culled earlier when zoomed out past this density. */
export const OVERLAY_DECIMATE_HEAVY_BARS_PER_PX = 10;

const HEAVY_KINDS = new Set<Drawing["kind"]>([
  "fib",
  "fibExt",
  "fibChannel",
  "fibCircles",
  "pitchfan",
  "pitchfork",
  "parallel",
  "measure",
]);

function drawingTimeExtents(d: Drawing): [number, number] {
  if (d.kind === "anchoredVwap") return [d.a.time as number, Infinity];
  const times: number[] = [d.a.time as number, d.b.time as number];
  for (const p of d.points ?? []) times.push(p.time as number);
  return [Math.min(...times), Math.max(...times)];
}

function timeAtLogical(bars: Bar[], logicalIdx: number): number {
  if (!bars.length) return 0;
  const i = Math.max(0, Math.min(bars.length - 1, Math.floor(logicalIdx)));
  return bars[i].time as number;
}

/**
 * When zoomed far out, drop off-screen and heavy overlay geometry so SVG stays cheap.
 * Hit-test still uses full `props.drawings`; only the overlay render path is trimmed.
 */
export function decimateDrawingsForViewport(
  drawings: Drawing[],
  bars: Bar[],
  visibleLogical: { from: number; to: number } | null,
  chartWidthPx: number,
  keepId?: string | null,
): Drawing[] {
  if (!drawings.length) return drawings;
  if (bars.length < 2 || chartWidthPx < 1) return drawings;

  const span =
    visibleLogical != null
      ? Math.max(1, visibleLogical.to - visibleLogical.from)
      : bars.length;
  const barsPerPixel = span / chartWidthPx;
  if (barsPerPixel < OVERLAY_DECIMATE_MIN_BARS_PER_PX) return drawings;

  const fromBar = timeAtLogical(bars, visibleLogical?.from ?? 0);
  const toBar = timeAtLogical(bars, visibleLogical?.to ?? bars.length - 1);
  const pad = Math.max(3600, Math.abs(toBar - fromBar) * 0.05);

  return drawings.filter((d) => {
    if (d.id === keepId) return true;
    const [tLo, tHi] = drawingTimeExtents(d);
    if (tHi < fromBar - pad || tLo > toBar + pad) return false;
    if (barsPerPixel >= OVERLAY_DECIMATE_HEAVY_BARS_PER_PX && HEAVY_KINDS.has(d.kind)) {
      return false;
    }
    return true;
  });
}