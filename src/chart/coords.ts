import type {
  Coordinate,
  IChartApi,
  ISeriesApi,
  Logical,
  Time,
  UTCTimestamp,
} from "lightweight-charts";
import type { ChartPoint, ScreenPoint } from "./types";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;
type TimeBar = { time: UTCTimestamp };

function asUtc(time: Time): UTCTimestamp | null {
  if (typeof time === "number") return time as UTCTimestamp;
  if (typeof time === "string") return null;
  return null;
}

export function pointFromClick(
  series: AnySeries,
  point: { x: number; y: number },
  time: Time,
): ChartPoint | null {
  const t = asUtc(time);
  const price = series.coordinateToPrice(point.y);
  if (t == null || price == null || Number.isNaN(price)) return null;
  return { time: t, price };
}

/** Map a unix time onto a logical bar index (extrapolates past the ends). */
export function timeToLogicalIndex(bars: TimeBar[], time: number): number {
  if (!bars.length) return 0;
  const t0 = bars[0].time as number;
  const tN = bars[bars.length - 1].time as number;

  if (time <= t0) {
    const dt = bars.length > 1 ? (bars[1].time as number) - t0 : 1;
    return dt ? (time - t0) / dt : 0;
  }
  if (time >= tN) {
    const n = bars.length - 1;
    const dt = n > 0 ? tN - (bars[n - 1].time as number) : 1;
    return dt ? n + (time - tN) / dt : n;
  }

  let lo = 0;
  let hi = bars.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const tm = bars[mid].time as number;
    if (tm === time) return mid;
    if (tm < time) lo = mid + 1;
    else hi = mid - 1;
  }
  const i0 = Math.max(0, hi);
  const i1 = Math.min(bars.length - 1, lo);
  if (i0 === i1) return i0;
  const a = bars[i0].time as number;
  const b = bars[i1].time as number;
  return a === b ? i0 : i0 + (time - a) / (b - a);
}

export function screenToChart(
  chart: IChartApi,
  series: AnySeries,
  p: ScreenPoint,
): ChartPoint | null {
  const el = chart.chartElement();
  const rect = el.getBoundingClientRect();
  const x = Math.max(0, Math.min(p.x, rect.width - 1));
  const y = Math.max(0, Math.min(p.y, rect.height - 1));
  const time = chart.timeScale().coordinateToTime(x);
  const price = series.coordinateToPrice(y);
  if (time == null || price == null) return null;
  const t = asUtc(time);
  if (t == null || Number.isNaN(price)) return null;
  return { time: t, price };
}

/**
 * Project a time/price point to SVG pixels.
 * Uses logicalToCoordinate so drawings survive pan/zoom when timeToCoordinate
 * would return null outside the visible window.
 */
export function chartToScreen(
  chart: IChartApi,
  series: AnySeries,
  p: ChartPoint,
  bars?: TimeBar[],
): ScreenPoint | null {
  const ts = chart.timeScale();
  let x = ts.timeToCoordinate(p.time);

  if (x == null && bars && bars.length) {
    const logical = timeToLogicalIndex(bars, p.time as number);
    x = ts.logicalToCoordinate(logical as Logical);
  }

  // Last-resort linear map from visible logical range
  if (x == null && bars && bars.length) {
    const vr = ts.getVisibleLogicalRange();
    const el = chart.chartElement();
    if (vr && el) {
      const logical = timeToLogicalIndex(bars, p.time as number);
      const w = el.clientWidth;
      const span = vr.to - vr.from || 1;
      x = (((logical - vr.from) / span) * w) as Coordinate;
    }
  }

  let y = series.priceToCoordinate(p.price);
  if (y == null) {
    // Extrapolate from visible price range via two probes
    const el = chart.chartElement();
    if (el) {
      const h = el.clientHeight;
      const p0 = series.coordinateToPrice(0 as Coordinate);
      const p1 = series.coordinateToPrice(h as Coordinate);
      if (p0 != null && p1 != null && p0 !== p1) {
        y = (((p0 - p.price) / (p0 - p1)) * h) as Coordinate;
      }
    }
  }

  if (x == null || y == null || Number.isNaN(x) || Number.isNaN(y)) return null;
  return { x: x as number, y: y as number };
}

export function snapToBar(
  chart: IChartApi,
  series: AnySeries,
  p: ScreenPoint,
  strength: number,
  bars: {
    time: UTCTimestamp;
    open: number;
    high: number;
    low: number;
    close: number;
  }[],
): ScreenPoint {
  if (strength <= 0 || !bars.length) return p;
  const time = chart.timeScale().coordinateToTime(p.x);
  if (time == null) return p;
  const t = asUtc(time);
  if (t == null) return p;

  let best = bars[0];
  let bestDt = Math.abs((best.time as number) - (t as number));
  for (const b of bars) {
    const dt = Math.abs((b.time as number) - (t as number));
    if (dt < bestDt) {
      best = b;
      bestDt = dt;
    }
  }
  const mapped = chartToScreen(
    chart,
    series,
    { time: best.time, price: best.close },
    bars,
  );
  if (!mapped || Math.abs(mapped.x - p.x) > strength * 5) return p;

  let bestY = p.y;
  let bestDy = strength + 1;
  for (const price of [best.open, best.high, best.low, best.close]) {
    const y = series.priceToCoordinate(price);
    if (y == null) continue;
    const dy = Math.abs(y - p.y);
    if (dy < bestDy && dy <= strength) {
      bestDy = dy;
      bestY = y;
    }
  }
  return { x: mapped.x, y: bestY };
}
