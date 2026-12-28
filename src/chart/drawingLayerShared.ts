import type React from "react";
import type { ChartPoint, Drawing, ScreenPoint } from "./types";

export type DrawingHitProps = {
  onPointerDown: (e: React.PointerEvent) => void;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
  draggable?: boolean;
};

export type DrawingDraft = {
  a: ScreenPoint;
  b: ScreenPoint;
  kind: Drawing["kind"];
  color: string;
  text?: string;
  chartA?: ChartPoint;
  chartB?: ChartPoint;
  barsPattern?: Drawing["barsPattern"];
  chartVertices?: ChartPoint[];
  /** Confirmed verts + cursor (polyline / path draft). */
  vertices?: ScreenPoint[];
};

export type DrawingRenderBase = {
  a: ScreenPoint;
  b: ScreenPoint;
  color: string;
  sw: number;
  lineStyle?: Drawing["lineStyle"];
  opacity: number;
  selected: boolean;
  hit: DrawingHitProps;
};

export function isFinitePoint(p: ScreenPoint | null | undefined): p is ScreenPoint {
  return p != null && Number.isFinite(p.x) && Number.isFinite(p.y);
}

export function finitePoints(pts?: ScreenPoint[]): ScreenPoint[] {
  if (!pts || !pts.length) return [];
  return pts.filter(isFinitePoint);
}

export function isFiniteSegment(seg: [ScreenPoint, ScreenPoint]): boolean {
  return isFinitePoint(seg[0]) && isFinitePoint(seg[1]);
}

export function pointsAttr(pts: ScreenPoint[]): string {
  return pts.map((p) => `${p.x},${p.y}`).join(" ");
}

export function strokeDash(style: Drawing["lineStyle"] | undefined): string | undefined {
  if (style === "dashed") return "8 5";
  if (style === "dotted") return "2 4";
  return undefined;
}

export function sanitizeStrokeWidth(strokeWidth: number | undefined, selected: boolean): number {
  if (strokeWidth != null && Number.isFinite(strokeWidth) && strokeWidth > 0) {
    return strokeWidth;
  }
  return selected ? 2 : 1.25;
}

export function extendLineEndpoints(
  kind: Drawing["kind"],
  a: ScreenPoint,
  b: ScreenPoint,
  extendLeft?: boolean,
  extendRight?: boolean,
): { lineA: ScreenPoint; lineB: ScreenPoint } {
  if (!(extendLeft || extendRight) || (kind !== "trend" && kind !== "ray" && kind !== "extended")) {
    return { lineA: a, lineB: b };
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!(len > 1e-6)) return { lineA: a, lineB: b };
  const ux = dx / len;
  const uy = dy / len;
  const EXT = 4000;
  const lineA = extendLeft || kind === "extended" ? { x: a.x - ux * EXT, y: a.y - uy * EXT } : a;
  const lineB =
    extendRight || kind === "ray" || kind === "extended"
      ? { x: b.x + ux * EXT, y: b.y + uy * EXT }
      : b;
  return { lineA, lineB };
}
