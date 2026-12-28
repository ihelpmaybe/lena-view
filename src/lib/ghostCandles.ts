import type { BarsPatternSnapshot, ChartPoint, Drawing, GhostCandle } from "../chart/types.ts";
import type { IChartApi, ISeriesApi } from "../chart/canvasChart.ts";
import { chartToScreen, timeToLogicalIndex } from "../chart/coords.ts";

export type CandleBar = {
  time: number;
  open?: unknown;
  high?: unknown;
  low?: unknown;
  close?: unknown;
};

type TimeBar = { time: number };
type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;

export const MAX_GHOST_CANDLES = 1000;

export function barInterval(bars: readonly TimeBar[], fallback = 3600): number {
  const diffs: number[] = [];
  for (let i = Math.max(1, bars.length - 30); i < bars.length; i++) {
    const dt = bars[i]!.time - bars[i - 1]!.time;
    if (Number.isFinite(dt) && dt > 0) diffs.push(dt);
  }
  if (!diffs.length) return fallback;
  diffs.sort((a, b) => a - b);
  return diffs[Math.floor(diffs.length / 2)]!;
}

/** Convert a logical index to time, extrapolating before and after loaded bars. */
export function logicalToChartTime(
  bars: readonly TimeBar[],
  logical: number,
  fallback = 3600,
): number {
  if (!bars.length) return logical * fallback;
  const n = bars.length - 1;
  if (logical < 0) {
    const dt = bars.length > 1 ? bars[1]!.time - bars[0]!.time : fallback;
    return bars[0]!.time + logical * (dt > 0 ? dt : fallback);
  }
  if (logical > n) {
    const dt = n > 0 ? bars[n]!.time - bars[n - 1]!.time : fallback;
    return bars[n]!.time + (logical - n) * (dt > 0 ? dt : fallback);
  }
  const i = Math.floor(logical);
  if (i === n || logical === i) return bars[i]!.time;
  return bars[i]!.time + (bars[i + 1]!.time - bars[i]!.time) * (logical - i);
}

export function nearestBarIndex(bars: readonly TimeBar[], time: number): number {
  if (!bars.length || !Number.isFinite(time)) return -1;
  return Math.max(0, Math.min(bars.length - 1, Math.round(timeToLogicalIndex([...bars], time))));
}

export function isGhostCandle(c: unknown): c is GhostCandle {
  if (!c || typeof c !== "object") return false;
  const v = c as Record<string, unknown>;
  return [v.open, v.high, v.low, v.close].every(
    (x) => typeof x === "number" && Number.isFinite(x),
  ) &&
    (v.high as number) >= Math.max(v.open as number, v.close as number) &&
    (v.low as number) <= Math.min(v.open as number, v.close as number);
}

/** Capture only the bars currently displayed, including during replay. */
export function captureBarsPattern(
  bars: readonly CandleBar[],
  first: ChartPoint,
  second: ChartPoint,
): BarsPatternSnapshot | null {
  const i0 = nearestBarIndex(bars, first.time);
  const i1 = nearestBarIndex(bars, second.time);
  if (i0 < 0 || i1 < 0) return null;
  const from = Math.min(i0, i1);
  const to = Math.max(i0, i1);
  if (to - from + 1 > MAX_GHOST_CANDLES) return null;
  const candles: GhostCandle[] = [];
  for (let i = from; i <= to; i++) {
    const b = bars[i]!;
    if (!isGhostCandle(b)) return null;
    candles.push({ open: b.open, high: b.high, low: b.low, close: b.close });
  }
  if (!candles.length) return null;
  return { basePrice: candles[0]!.open, candles };
}

export type PositionedGhostCandle = GhostCandle & { time: number };

export function positionBarsPattern(
  snapshot: BarsPatternSnapshot,
  anchor: ChartPoint,
  bars: readonly TimeBar[],
): PositionedGhostCandle[] {
  const start = timeToLogicalIndex([...bars], anchor.time);
  const delta = anchor.price - snapshot.basePrice;
  return snapshot.candles.map((c, i) => ({
    time: logicalToChartTime(bars, start + i),
    open: c.open + delta,
    high: c.high + delta,
    low: c.low + delta,
    close: c.close + delta,
  }));
}

export function makeBarsPatternDrawing(
  id: string,
  snapshot: BarsPatternSnapshot,
  destination: ChartPoint,
  bars: readonly TimeBar[],
  color: string,
): Drawing {
  const index = Math.round(timeToLogicalIndex([...bars], destination.time));
  const a: ChartPoint = {
    time: logicalToChartTime(bars, index),
    price: destination.price,
  };
  const positioned = positionBarsPattern(snapshot, a, bars);
  const last = positioned[positioned.length - 1]!;
  return {
    id,
    kind: "barsPattern",
    a,
    b: { time: last.time, price: last.close },
    color,
    text: "@lena:barsPattern",
    barsPattern: {
      basePrice: snapshot.basePrice,
      candles: snapshot.candles.map((c) => ({ ...c })),
    },
  };
}

export type ScreenGhostCandle = {
  x: number;
  open: number;
  high: number;
  low: number;
  close: number;
  bullish: boolean;
  width: number;
};

export function projectGhostCandles(
  chart: IChartApi,
  series: AnySeries,
  candles: readonly PositionedGhostCandle[],
  bars: readonly TimeBar[],
): ScreenGhostCandle[] {
  const ts = chart.timeScale();
  const x0 = ts.logicalToCoordinate(0);
  const x1 = ts.logicalToCoordinate(1);
  const spacing = x0 != null && x1 != null ? Math.abs(x1 - x0) : 8;
  const width = Math.max(1, Math.min(24, spacing * 0.65));
  const out: ScreenGhostCandle[] = [];
  for (const c of candles) {
    const hi = chartToScreen(chart, series, { time: c.time, price: c.high }, [...bars]);
    const lo = chartToScreen(chart, series, { time: c.time, price: c.low }, [...bars]);
    const op = series.priceToCoordinate(c.open);
    const cl = series.priceToCoordinate(c.close);
    if (!hi || !lo || op == null || cl == null) continue;
    if (![hi.x, hi.y, lo.y, op, cl].every(Number.isFinite)) continue;
    out.push({
      x: hi.x,
      open: op,
      high: hi.y,
      low: lo.y,
      close: cl,
      bullish: c.close >= c.open,
      width,
    });
  }
  return out;
}

/** Extrapolate a pointer position into the empty area beyond loaded bars. */
export function futureChartPoint(
  chart: IChartApi,
  series: AnySeries,
  point: { x: number; y: number },
  bars: readonly TimeBar[],
): ChartPoint | null {
  if (!bars.length) return null;
  const logical = chart.timeScale().coordinateToLogical(point.x);
  const price = series.coordinateToPrice(point.y);
  if (logical == null || !Number.isFinite(logical) || price == null || !Number.isFinite(price)) {
    return null;
  }
  const rounded = Math.round(logical);
  if (rounded < bars.length) return null;
  return { time: logicalToChartTime(bars, rounded), price };
}

/** Expand the viewport when a newly placed drawing extends past its right edge. */
export function revealFutureDrawing(
  chart: IChartApi,
  bars: readonly TimeBar[],
  endTime: number,
): void {
  if (!bars.length) return;
  const ts = chart.timeScale();
  const range = ts.getVisibleLogicalRange();
  if (!range) return;
  const end = timeToLogicalIndex([...bars], endTime);
  if (end + 1 > range.to) {
    ts.setVisibleLogicalRange({ from: range.from, to: end + 3 });
  }
}
