/**
 * Screen-space geometry for Fibonacci, Gann, Pitchfork, Channel, Wave, and Line drawings.
 */
import {
  FIB_LEVELS,
  type ChartPoint,
  type ScreenPoint,
} from "../chart/types.ts";
import type { PitchforkVariant } from "./channelTools.ts";

const INF_LEN = 5000;

/** Fib time-zone vertical spacing (standard set + common extensions). */
export const FIB_TIME_LEVELS = [...FIB_LEVELS, 1.618, 2.618, 3.618, 4.236] as const;

/** Screen X positions for Fib Time Zone verticals (origin→end = one period). */
export function fibTimezoneScreenLineXs(origin: ScreenPoint, end: ScreenPoint): number[] {
  const dx = end.x - origin.x;
  if (!Number.isFinite(dx) || Math.abs(dx) < 0.5) return [];
  const xs: number[] = [];
  for (let band = -4; band <= 16; band++) {
    for (const lv of FIB_TIME_LEVELS) {
      xs.push(origin.x + dx * (band + lv));
    }
  }
  return xs;
}

/** Trend-based fib time: verticals at fib spacing along A→B length (projected to X). */
export function trendBasedFibTimeScreenLineXs(origin: ScreenPoint, end: ScreenPoint): number[] {
  const dx = end.x - origin.x;
  const dy = end.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len < 0.5) return [];
  const ux = dx / len;
  const xs: number[] = [];
  for (let band = -3; band <= 12; band++) {
    for (const lv of FIB_TIME_LEVELS) {
      const along = (band + lv) * len;
      xs.push(origin.x + ux * along);
    }
  }
  return xs;
}

export function fibTimeScreenLineXs(
  origin: ScreenPoint,
  end: ScreenPoint,
  variant: "timezone" | "trendBased" = "timezone",
): number[] {
  return variant === "trendBased"
    ? trendBasedFibTimeScreenLineXs(origin, end)
    : fibTimezoneScreenLineXs(origin, end);
}

/** Screen X positions for repeating time-cycle vertical lines (origin + one period). */
export function timeCycleScreenLineXs(origin: ScreenPoint, period: ScreenPoint): number[] {
  const dx = period.x - origin.x;
  if (!Number.isFinite(dx) || Math.abs(dx) < 0.5) return [];
  const xs: number[] = [];
  for (let k = -24; k <= 56; k++) {
    xs.push(origin.x + k * dx);
  }
  return xs;
}

/** Screen Y positions for repeating cyclic horizontal lines (origin + one period). */
export function cyclicLinesScreenLineYs(origin: ScreenPoint, period: ScreenPoint): number[] {
  const dy = period.y - origin.y;
  if (!Number.isFinite(dy) || Math.abs(dy) < 0.5) return [];
  const ys: number[] = [];
  for (let k = -24; k <= 56; k++) {
    ys.push(origin.y + k * dy);
  }
  return ys;
}

/** Fibonacci spiral polyline in screen space (golden growth from center toward edge). */
export function fibSpiralScreenPoints(
  center: ScreenPoint,
  edge: ScreenPoint,
  steps = 72,
): ScreenPoint[] {
  const n = Number.isFinite(steps) ? Math.max(1, Math.floor(steps)) : 72;
  const r0 = Math.max(4, Math.hypot(edge.x - center.x, edge.y - center.y));
  const theta0 = Math.atan2(edge.y - center.y, edge.x - center.x);
  const growth = (1 + Math.sqrt(5)) / 2;
  const pts: ScreenPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const theta = theta0 + t * Math.PI * 2.2;
    const r = r0 * Math.pow(growth, t * 0.22 - 0.05);
    pts.push({
      x: center.x + r * Math.cos(theta),
      y: center.y + r * Math.sin(theta),
    });
  }
  return pts;
}

/** Fib wedge: rays from apex through Fib subdivisions of the A→B angle span. */
export function fibWedgeSegments(
  apex: ScreenPoint,
  edge: ScreenPoint,
): [ScreenPoint, ScreenPoint][] {
  const base = Math.atan2(edge.y - apex.y, edge.x - apex.x);
  const span = Math.PI / 3;
  const rays: [ScreenPoint, ScreenPoint][] = [];
  for (const lv of FIB_LEVELS) {
    const ang = base - span / 2 + span * lv;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    rays.push([
      { x: apex.x, y: apex.y },
      { x: apex.x + ux * INF_LEN, y: apex.y + uy * INF_LEN },
    ]);
  }
  return rays;
}

/** Sine wave between two screen anchors (cycles scale with horizontal distance). */
export function sineLineScreenPoints(
  a: ScreenPoint,
  b: ScreenPoint,
  steps = 56,
): ScreenPoint[] {
  const n = Number.isFinite(steps) ? Math.max(1, Math.floor(steps)) : 56;
  const dx = b.x - a.x;
  const cycles = Math.max(1, Math.round(Math.abs(dx) / 80));
  const midY = (a.y + b.y) / 2;
  const amp = Math.max(12, Math.abs(b.y - a.y) * 0.5, Math.abs(dx) * 0.08);
  const pts: ScreenPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = a.x + dx * t;
    const y = midY + amp * Math.sin(t * cycles * Math.PI * 2);
    pts.push({ x, y });
  }
  return pts;
}

/** SVG path for a pie sector: center `apex`, rim point `rim` (0 rad → rim angle). */
export function sectorSvgPath(apex: ScreenPoint, rim: ScreenPoint): string {
  const r = Math.max(4, Math.hypot(rim.x - apex.x, rim.y - apex.y));
  const ang2 = Math.atan2(rim.y - apex.y, rim.x - apex.x);
  const x1 = apex.x + r;
  const y1 = apex.y;
  const large = Math.abs(ang2) > Math.PI ? 1 : 0;
  const sweep = ang2 >= 0 ? 1 : 0;
  return `M ${apex.x} ${apex.y} L ${x1} ${y1} A ${r} ${r} 0 ${large} ${sweep} ${rim.x} ${rim.y} Z`;
}

/** Extension level price: anchor C + (B − A) × ratio (trend-based Fib). */
export function fibExtensionPrice(
  a: ChartPoint,
  b: ChartPoint,
  c: ChartPoint,
  level: number,
): number {
  return c.price + (b.price - a.price) * level;
}

export function segmentAt(
  a: ScreenPoint,
  b: ScreenPoint,
  bothWays: boolean,
): [ScreenPoint, ScreenPoint] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  if (bothWays) {
    return [
      { x: a.x - ux * INF_LEN, y: a.y - uy * INF_LEN },
      { x: a.x + ux * INF_LEN, y: a.y + uy * INF_LEN },
    ];
  }
  return [a, { x: a.x + ux * INF_LEN, y: a.y + uy * INF_LEN }];
}

/** Squared distance from screen point to line segment (for pick / hit-test). */
export function distSqToSegment(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    const ex = p.x - a.x;
    const ey = p.y - a.y;
    return ex * ex + ey * ey;
  }
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const qx = a.x + t * dx;
  const qy = a.y + t * dy;
  const ex = p.x - qx;
  const ey = p.y - qy;
  return ex * ex + ey * ey;
}

/** Screen offset from line A→B to point C (parallel channel width). */
export function parallelChannelOffset(
  a: ScreenPoint,
  b: ScreenPoint,
  c: ScreenPoint,
): ScreenPoint {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return { x: c.x - a.x, y: c.y - a.y };
  let t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  return { x: c.x - px, y: c.y - py };
}

/** Point on a fib channel rail at level t ∈ [0,1] (0 = base A→B, 1 = opposite rail). */
export function fibChannelRailPoint(
  sa: ScreenPoint,
  sb: ScreenPoint,
  off: ScreenPoint,
  t: number,
  end: "a" | "b",
): ScreenPoint {
  const base = end === "a" ? sa : sb;
  return { x: base.x + off.x * t, y: base.y + off.y * t };
}

export type PitchforkTines = {
  median: [ScreenPoint, ScreenPoint];
  upper: [ScreenPoint, ScreenPoint];
  lower: [ScreenPoint, ScreenPoint];
};

function infiniteRayThrough(pt: ScreenPoint, ux: number, uy: number): [ScreenPoint, ScreenPoint] {
  return [
    { x: pt.x - ux * INF_LEN, y: pt.y - uy * INF_LEN },
    { x: pt.x + ux * INF_LEN, y: pt.y + uy * INF_LEN },
  ];
}

/** Pitchfork variants: Andrews (default), Schiff, Modified Schiff, Inside. */
export function pitchforkTineSegments(
  p0: ScreenPoint,
  p1: ScreenPoint,
  p2: ScreenPoint,
  variant: PitchforkVariant = "andrews",
): PitchforkTines {
  const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  let origin = mid;
  let target = p2;
  if (variant === "schiff") {
    target = {
      x: mid.x + (p2.x - mid.x) * 0.5,
      y: mid.y + (p2.y - mid.y) * 0.5,
    };
  } else if (variant === "modifiedSchiff") {
    origin = {
      x: mid.x + (p2.x - mid.x) * 0.5,
      y: mid.y + (p2.y - mid.y) * 0.5,
    };
    target = p2;
  }
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  if (variant === "inside") {
    const forkJoin = {
      x: mid.x + (p2.x - mid.x) * 0.65,
      y: mid.y + (p2.y - mid.y) * 0.65,
    };
    return {
      median: [mid, p2],
      upper: [p1, forkJoin],
      lower: [p0, forkJoin],
    };
  }

  return {
    median: infiniteRayThrough(origin, ux, uy),
    upper: infiniteRayThrough(p1, ux, uy),
    lower: infiniteRayThrough(p0, ux, uy),
  };
}

/** Max radius for Fib Circles: center at `center`, edge at `edge`. */
export function fibCirclesMaxRadius(center: ScreenPoint, edge: ScreenPoint): number {
  return Math.hypot(edge.x - center.x, edge.y - center.y);
}

/** Fib speed resistance arcs — quadrant arcs at each FIB level × radius (center → edge). */
export function fibSpeedArcsSvgPaths(center: ScreenPoint, edge: ScreenPoint): string[] {
  const rMax = Math.max(4, Math.hypot(edge.x - center.x, edge.y - center.y));
  const ang0 = Math.atan2(edge.y - center.y, edge.x - center.x);
  const ang1 = ang0 + Math.PI / 2;
  const paths: string[] = [];
  for (const lv of FIB_LEVELS) {
    if (lv < 1e-6) continue;
    const r = lv * rMax;
    const x0 = center.x + r * Math.cos(ang0);
    const y0 = center.y + r * Math.sin(ang0);
    const x1 = center.x + r * Math.cos(ang1);
    const y1 = center.y + r * Math.sin(ang1);
    paths.push(`M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`);
  }
  return paths;
}

/** Pitchfan: rays from apex through Fib divisions of baseline P0→P1. */
export function pitchfanFanSegments(
  p0: ScreenPoint,
  p1: ScreenPoint,
  apex: ScreenPoint,
): [ScreenPoint, ScreenPoint][] {
  const rays: [ScreenPoint, ScreenPoint][] = [];
  for (const lv of FIB_LEVELS) {
    const bx = p0.x + (p1.x - p0.x) * lv;
    const by = p0.y + (p1.y - p0.y) * lv;
    const dx = bx - apex.x;
    const dy = by - apex.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    rays.push([
      { x: apex.x - ux * INF_LEN, y: apex.y - uy * INF_LEN },
      { x: apex.x + ux * INF_LEN, y: apex.y + uy * INF_LEN },
    ]);
  }
  return rays;
}

/** Fib Speed Resistance Fan — 2-click fan (horizontal base at apex Y, rays via FIB_LEVELS). */
export function fibSpeedFanSegments(
  apex: ScreenPoint,
  corner: ScreenPoint,
): [ScreenPoint, ScreenPoint][] {
  const x0 = Math.min(apex.x, corner.x);
  const x1 = Math.max(apex.x, corner.x);
  return pitchfanFanSegments({ x: x0, y: apex.y }, { x: x1, y: apex.y }, corner);
}

/** Trend angle in degrees from horizontal (screen Y down). */
export function trendAngleDegrees(a: ScreenPoint, b: ScreenPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return 0;
  const rad = Math.atan2(-dy, dx);
  return Math.round(((rad * 180) / Math.PI) * 10) / 10;
}

/** Classic Gann fan slopes (price/time style) as dx:dy ratios from apex→corner. */
export const GANN_FAN_RATIOS = [
  [1, 8],
  [1, 4],
  [1, 3],
  [1, 2],
  [1, 1],
  [2, 1],
  [3, 1],
  [4, 1],
  [8, 1],
] as const;

/** Gann Fan: rays from `a` through the rectangle toward `b`. */
export function gannFanSegments(a: ScreenPoint, b: ScreenPoint): [ScreenPoint, ScreenPoint][] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rays: [ScreenPoint, ScreenPoint][] = [];
  for (const [rx, ry] of GANN_FAN_RATIOS) {
    const scale = Math.max(rx, ry);
    const sx = dx * (rx / scale);
    const sy = dy * (ry / scale);
    const len = Math.hypot(sx, sy) || 1;
    const ux = sx / len;
    const uy = sy / len;
    rays.push([
      { x: a.x, y: a.y },
      { x: a.x + ux * INF_LEN, y: a.y + uy * INF_LEN },
    ]);
  }
  return rays;
}

/** Gann Box / Square grid lines inside axis-aligned bbox (screen). */
export function gannBoxGridLines(
  a: ScreenPoint,
  b: ScreenPoint,
  divisions = 4,
  square = false,
): [ScreenPoint, ScreenPoint][] {
  const divs = Number.isFinite(divisions) ? Math.max(1, Math.floor(divisions)) : 4;
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  let y1 = Math.max(a.y, b.y);
  if (square) {
    const side = Math.max(x1 - x0, y1 - y0);
    y1 = y0 + side;
  }
  const lines: [ScreenPoint, ScreenPoint][] = [];
  for (let i = 0; i <= divs; i++) {
    const t = i / divs;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    lines.push([
      { x, y: y0 },
      { x, y: y1 },
    ]);
    lines.push([
      { x: x0, y },
      { x: x1, y },
    ]);
  }
  return lines;
}
