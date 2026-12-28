import type { ChartPoint, ScreenPoint } from "../chart/types.ts";

export const POLYLINE_FINISH_PX = 8;

export function sameChartPoint(a: ChartPoint, b: ChartPoint): boolean {
  return a.time === b.time && a.price === b.price;
}

export function cleanPolylinePoints(points: readonly ChartPoint[]): ChartPoint[] {
  const out: ChartPoint[] = [];
  for (const p of points) {
    if (!Number.isFinite(p.time) || !Number.isFinite(p.price)) continue;
    const prev = out[out.length - 1];
    if (!prev || !sameChartPoint(prev, p)) out.push(p);
  }
  return out;
}

export function polylineClickAction(
  kind: "path" | "polyline",
  points: readonly ChartPoint[],
  pt: ChartPoint,
  project?: (p: ChartPoint) => ScreenPoint | null,
): "add" | "ignore" | "finish" | "close" {
  if (!points.length) return "add";
  const current = project?.(pt) ?? null;
  const near = (other: ChartPoint): boolean => {
    if (sameChartPoint(other, pt)) return true;
    const screen = project?.(other);
    return Boolean(
      current &&
      screen &&
      Math.hypot(current.x - screen.x, current.y - screen.y) <= POLYLINE_FINISH_PX,
    );
  };
  if (kind === "polyline" && points.length >= 3 && near(points[0]!)) return "close";
  if (near(points[points.length - 1]!)) {
    return points.length >= 2 ? "finish" : "ignore";
  }
  return "add";
}

export function polylineHint(kind: "path" | "polyline", count: number): string {
  const name = kind === "path" ? "Path" : "Polyline";
  if (count < 2) return `${name}: click next point · Esc cancels`;
  const close = kind === "polyline" && count >= 3 ? " · click first point to close" : "";
  return `${name}: ${count} points · click last point, double-click or Enter to finish${close}`;
}
