import type { ChartPoint, DrawingKind, ScreenPoint } from "../chart/types.ts";
import { timeToLogicalIndex } from "../chart/coords.ts";
import { logicalToChartTime, type CandleBar, type PositionedGhostCandle } from "./ghostCandles.ts";

export type ForecastVariant = "forecast" | "projection" | "ghostFeed";

export function forecastVariant(kind: DrawingKind, text?: string): ForecastVariant | null {
  if (kind === "forecast" || kind === "projection" || kind === "ghostFeed") return kind;
  if (kind === "long" && (text === "Forecast" || text?.startsWith("Forecast@"))) return "forecast";
  if (kind === "extended" && text === "Projection") return "projection";
  if (kind === "extended" && text === "@lena:ghost") return "ghostFeed";
  return null;
}

export type ForecastStats = {
  delta: number;
  percent: number | null;
  bars: number;
  direction: "up" | "down" | "flat";
  status: "pending" | "reached" | "missed";
};

export function forecastStats(
  a: ChartPoint,
  b: ChartPoint,
  bars: readonly CandleBar[],
): ForecastStats {
  const delta = b.price - a.price;
  const percent = a.price !== 0 ? (delta / Math.abs(a.price)) * 100 : null;
  const direction = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  const count = bars.length
    ? Math.abs(Math.round(timeToLogicalIndex([...bars], b.time) - timeToLogicalIndex([...bars], a.time)))
    : 0;
  let status: ForecastStats["status"] = "pending";
  const last = bars[bars.length - 1];
  if (last && b.time > a.time && last.time >= b.time) {
    status = "missed";
    for (const bar of bars) {
      if (bar.time <= a.time || bar.time > b.time) continue;
      if (direction === "up" && typeof bar.high === "number" && bar.high >= b.price) {
        status = "reached";
        break;
      }
      if (direction === "down" && typeof bar.low === "number" && bar.low <= b.price) {
        status = "reached";
        break;
      }
    }
  }
  return { delta, percent, bars: count, direction, status };
}

export const PROJECTION_RATIOS = [0.618, 1, 1.618] as const;

/** Repeat the reference move A→B starting at C, at several extension ratios. */
export function projectionChartPoints(
  points: readonly ChartPoint[],
  bars: readonly { time: number }[],
): { ratio: number; point: ChartPoint }[] {
  if (points.length < 2) return [];
  const a = points[0]!;
  const b = points[1]!;
  const c = points.length >= 3 ? points[2]! : b;
  const timeList = [...bars];
  return PROJECTION_RATIOS.map((ratio) => {
    const time = bars.length
      ? logicalToChartTime(
          bars,
          timeToLogicalIndex(timeList, c.time) +
            (timeToLogicalIndex(timeList, b.time) - timeToLogicalIndex(timeList, a.time)) * ratio,
        )
      : c.time + (b.time - a.time) * ratio;
    return {
      ratio,
      point: { time, price: c.price + (b.price - a.price) * ratio },
    };
  });
}

export function forecastCone(a: ScreenPoint, b: ScreenPoint): ScreenPoint[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return [a, b];
  const spread = Math.max(12, Math.min(70, len * 0.18));
  const nx = -dy / len;
  const ny = dx / len;
  return [
    a,
    { x: b.x + nx * spread, y: b.y + ny * spread },
    { x: b.x - nx * spread, y: b.y - ny * spread },
  ];
}

function noise(i: number, salt: number): number {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** Deterministic synthetic candles following the user's chosen start and end. */
export function generateGhostFeed(
  a: ChartPoint,
  b: ChartPoint,
  bars: readonly CandleBar[],
): PositionedGhostCandle[] {
  const timeList = [...bars];
  const start = bars.length ? timeToLogicalIndex(timeList, a.time) : 0;
  const end = bars.length ? timeToLogicalIndex(timeList, b.time) : 1;
  const distance = Math.abs(end - start);
  const count = Math.max(1, Math.min(300, Math.round(distance)));

  const recent = bars.slice(-20);
  const ranges = recent
    .map((bar) =>
      typeof bar.high === "number" && typeof bar.low === "number" ? bar.high - bar.low : NaN,
    )
    .filter((v) => Number.isFinite(v) && v > 0);
  const avgRange = ranges.length
    ? ranges.reduce((sum, v) => sum + v, 0) / ranges.length
    : Math.max(Math.abs(b.price - a.price) / count, Math.abs(a.price) * 0.002, 0.000001);

  const out: PositionedGhostCandle[] = [];
  let open = a.price;
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / count;
    const trend = a.price + (b.price - a.price) * t;
    const close =
      i === count - 1
        ? b.price
        : trend + noise(i, 1) * avgRange * 0.45 * Math.sin(Math.PI * t);
    const high = Math.max(open, close) + avgRange * (0.15 + 0.2 * Math.abs(noise(i, 2)));
    const low = Math.min(open, close) - avgRange * (0.15 + 0.2 * Math.abs(noise(i, 3)));
    const index = start + (end - start) * (count === 1 ? 0 : i / (count - 1));
    const time = bars.length
      ? logicalToChartTime(bars, index)
      : a.time + (b.time - a.time) * (count === 1 ? 0 : i / (count - 1));
    out.push({
      time,
      open,
      high,
      low,
      close,
    });
    open = close;
  }
  return out;
}
