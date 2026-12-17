import type {
  Coordinate,
  IChartApi,
  ISeriesApi,
  Logical,
  Time,
  UTCTimestamp,
} from "lightweight-charts";
import type { ChartPoint, MagnetMode, ScreenPoint } from "./types";

export type OhlcBar = {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
};

/** Pixel radius for weak magnet price snap; horizontal snap uses ×5. */
export const MAGNET_WEAK_PX = 14;

export function nearestBarByTime(bars: OhlcBar[], time: number): OhlcBar | null {
  if (!bars.length || !Number.isFinite(time)) return null;
  let best: OhlcBar | null = null;
  let bestDt = Infinity;
  for (const b of bars) {
    const bt = b.time as number;
    if (!Number.isFinite(bt)) continue;
    const dt = Math.abs(bt - time);
    if (dt < bestDt) {
      best = b;
      bestDt = dt;
    }
  }
  return best;
}

export function nearestOhlcPrice(
  bar: Pick<OhlcBar, "open" | "high" | "low" | "close">,
  price: number,
): number {
  const candidates = [bar.close, bar.open, bar.high, bar.low].filter(Number.isFinite);
  if (!candidates.length) return Number.isFinite(price) ? price : 0;
  if (!Number.isFinite(price)) return candidates[0];
  let best = candidates[0];
  let bestD = Math.abs(best - price);
  for (let i = 1; i < candidates.length; i++) {
    const p = candidates[i];
    const d = Math.abs(p - price);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;
type TimeBar = { time: UTCTimestamp };

function asUtc(time: Time): UTCTimestamp | null {
  if (typeof time === "number" && Number.isFinite(time)) return time as UTCTimestamp;
  return null;
}

export function pointFromClick(
  series: AnySeries,
  point: { x: number; y: number },
  time: Time,
): ChartPoint | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  const t = asUtc(time);
  if (t == null) return null;
  const price = series.coordinateToPrice(point.y);
  if (price == null || !Number.isFinite(price)) return null;
  return { time: t, price };
}

/** Map a unix time onto a logical bar index (extrapolates past the ends). */
export function timeToLogicalIndex(bars: TimeBar[], time: number): number {
  if (!bars.length || !Number.isFinite(time)) return 0;
  const t0 = bars[0].time as number;
  const tN = bars[bars.length - 1].time as number;
  if (!Number.isFinite(t0) || !Number.isFinite(tN)) return 0;

  if (time <= t0) {
    const dt = bars.length > 1 ? (bars[1].time as number) - t0 : 1;
    return Number.isFinite(dt) && Math.abs(dt) > 1e-12 ? (time - t0) / dt : 0;
  }
  if (time >= tN) {
    const n = bars.length - 1;
    const dt = n > 0 ? tN - (bars[n - 1].time as number) : 1;
    return Number.isFinite(dt) && Math.abs(dt) > 1e-12 ? n + (time - tN) / dt : n;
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
  const span = b - a;
  if (!Number.isFinite(span) || Math.abs(span) < 1e-12) return i0;
  return i0 + (time - a) / span;
}

export function screenToChart(
  chart: IChartApi,
  series: AnySeries,
  p: ScreenPoint,
): ChartPoint | null {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const el = chart.chartElement();
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (!(rect.width > 0) || !(rect.height > 0)) return null;
  const x = Math.max(0, Math.min(p.x, rect.width - 1));
  const y = Math.max(0, Math.min(p.y, rect.height - 1));
  const time = chart.timeScale().coordinateToTime(x);
  const price = series.coordinateToPrice(y);
  if (time == null || price == null || !Number.isFinite(price)) return null;
  const t = asUtc(time);
  if (t == null) return null;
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
  if (!Number.isFinite(p.time as number) || !Number.isFinite(p.price)) return null;
  const ts = chart.timeScale();
  let x = ts.timeToCoordinate(p.time);

  if ((x == null || !Number.isFinite(x)) && bars && bars.length) {
    const logical = timeToLogicalIndex(bars, p.time as number);
    if (Number.isFinite(logical)) {
      x = ts.logicalToCoordinate(logical as Logical);
    }
  }

  // Last-resort linear map from visible logical range
  if ((x == null || !Number.isFinite(x)) && bars && bars.length) {
    const vr = ts.getVisibleLogicalRange();
    const el = chart.chartElement();
    if (vr && el && el.clientWidth > 0 && Number.isFinite(vr.from) && Number.isFinite(vr.to)) {
      const span = vr.to - vr.from;
      if (Math.abs(span) > 1e-9) {
        const logical = timeToLogicalIndex(bars, p.time as number);
        if (Number.isFinite(logical)) {
          x = (((logical - vr.from) / span) * el.clientWidth) as Coordinate;
        }
      }
    }
  }

  let y = series.priceToCoordinate(p.price);
  if (y == null || !Number.isFinite(y)) {
    // Extrapolate from visible main-pane price range via two in-pane probes
    const el = chart.chartElement();
    if (el && el.clientHeight > 1) {
      const h = el.clientHeight;
      const probeY = Math.max(1, Math.min(h - 1, Math.floor(h * 0.5)));
      const p0 = series.coordinateToPrice(0 as Coordinate);
      let p1 = series.coordinateToPrice(probeY as Coordinate);
      let spanY = probeY;
      if (p1 == null || !Number.isFinite(p1)) {
        p1 = series.coordinateToPrice((h - 1) as Coordinate);
        spanY = h - 1;
      }
      if (
        p0 != null &&
        p1 != null &&
        Number.isFinite(p0) &&
        Number.isFinite(p1) &&
        Math.abs(p0 - p1) > 1e-12
      ) {
        y = (((p0 - p.price) / (p0 - p1)) * spanY) as Coordinate;
      }
    }
  }

  if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: x as number, y: y as number };
}

function nearestBarForX(chart: IChartApi, x: number, bars: OhlcBar[]): OhlcBar | null {
  if (!bars.length || !Number.isFinite(x)) return null;
  const ts = chart.timeScale();
  const time = ts.coordinateToTime(x);
  if (time != null) {
    const t = asUtc(time);
    if (t != null) {
      return nearestBarByTime(bars, clampTimeToBars(t as number, bars));
    }
  }
  const logical = ts.coordinateToLogical(x);
  if (logical != null && Number.isFinite(logical)) {
    const idx = Math.max(0, Math.min(bars.length - 1, Math.round(logical as number)));
    return bars[idx] ?? null;
  }
  return null;
}

function snapToBarStrong(
  chart: IChartApi,
  series: AnySeries,
  p: ScreenPoint,
  bars: OhlcBar[],
): ScreenPoint {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return p;
  const best = nearestBarForX(chart, p.x, bars);
  if (!best) return p;

  const mapped = chartToScreen(
    chart,
    series,
    { time: best.time, price: best.close },
    bars,
  );
  if (!mapped) return p;

  const hoverPrice = series.coordinateToPrice(p.y);
  const snapPrice =
    hoverPrice != null && Number.isFinite(hoverPrice)
      ? nearestOhlcPrice(best, hoverPrice)
      : best.close;
  const y = series.priceToCoordinate(snapPrice);
  return { x: mapped.x, y: y != null && Number.isFinite(y) ? y : mapped.y };
}

export function magnetSnapScreen(
  chart: IChartApi,
  series: AnySeries,
  p: ScreenPoint,
  magnet: MagnetMode | undefined,
  bars: OhlcBar[],
): ScreenPoint {
  if (!magnet || magnet === "off" || !bars.length) return p;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return p;
  if (magnet === "strong") return snapToBarStrong(chart, series, p, bars);
  return snapToBar(chart, series, p, MAGNET_WEAK_PX, bars);
}

/** Clamp unix time to the loaded bar window (replay hides future bars). */
export function clampTimeToBars(time: number, bars: OhlcBar[]): number {
  if (!bars.length || !Number.isFinite(time)) return time;
  const t0 = bars[0]!.time as number;
  const tN = bars[bars.length - 1]!.time as number;
  if (!Number.isFinite(t0) || !Number.isFinite(tN)) return time;
  const lo = Math.min(t0, tN);
  const hi = Math.max(t0, tN);
  return Math.min(Math.max(time, lo), hi);
}

/** Map a pointer to chart time/price, applying weak or strong OHLC magnet when enabled. */
export function chartPointForPlacement(
  chart: IChartApi,
  series: AnySeries,
  screen: ScreenPoint,
  time: Time,
  magnet: MagnetMode | undefined,
  bars: OhlcBar[],
  options?: { clampToBars?: boolean },
): ChartPoint | null {
  if (!Number.isFinite(screen.x) || !Number.isFinite(screen.y)) return null;
  const snapped = magnetSnapScreen(chart, series, screen, magnet, bars);
  const pt =
    screenToChart(chart, series, snapped) ?? pointFromClick(series, screen, time);
  if (!pt) return null;
  if (options?.clampToBars && bars.length) {
    return {
      ...pt,
      time: clampTimeToBars(pt.time as number, bars) as ChartPoint["time"],
    };
  }
  return pt;
}

export function snapToBar(
  chart: IChartApi,
  series: AnySeries,
  p: ScreenPoint,
  strength: number,
  bars: OhlcBar[],
): ScreenPoint {
  if (!Number.isFinite(strength) || strength <= 0 || !bars.length) return p;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return p;
  const best = nearestBarForX(chart, p.x, bars);
  if (!best) return p;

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
    if (!Number.isFinite(price)) continue;
    const y = series.priceToCoordinate(price);
    if (y == null || !Number.isFinite(y)) continue;
    const dy = Math.abs(y - p.y);
    if (dy < bestDy && dy <= strength) {
      bestDy = dy;
      bestY = y;
    }
  }
  return { x: mapped.x, y: bestY };
}
