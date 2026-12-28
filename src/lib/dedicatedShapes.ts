import type { ScreenPoint } from "../chart/types.ts";

export type Segment = [ScreenPoint, ScreenPoint];

export function circleGeometry(center: ScreenPoint, edge: ScreenPoint) {
  return {
    cx: center.x,
    cy: center.y,
    r: Math.hypot(edge.x - center.x, edge.y - center.y),
  };
}

/** Alternating swing points: 1–3 and 2–4 form the two triangle boundaries. */
export function trianglePatternGeometry(points: readonly ScreenPoint[]): {
  boundaries: Segment[];
  polygon: ScreenPoint[];
  apex: ScreenPoint | null;
  classification: string;
} {
  if (points.length < 4) {
    return { boundaries: [], polygon: [], apex: null, classification: "Triangle Pattern" };
  }
  const [p0, p1, p2, p3] = points as [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint];
  const first: Segment = [p0, p2];
  const second: Segment = [p1, p3];

  const d1 = { x: p2.x - p0.x, y: p2.y - p0.y };
  const d2 = { x: p3.x - p1.x, y: p3.y - p1.y };
  const cross = d1.x * d2.y - d1.y * d2.x;
  let apex: ScreenPoint | null = null;
  const endX = Math.max(p0.x, p1.x, p2.x, p3.x);
  const startX = Math.min(p0.x, p1.x, p2.x, p3.x);

  if (Math.abs(cross) > 1e-9) {
    const t = ((p1.x - p0.x) * d2.y - (p1.y - p0.y) * d2.x) / cross;
    const candidate = { x: p0.x + d1.x * t, y: p0.y + d1.y * t };
    const span = Math.max(1, endX - startX);
    if (
      Number.isFinite(candidate.x) &&
      Number.isFinite(candidate.y) &&
      candidate.x >= endX - 1e-6 &&
      candidate.x <= endX + span * 3
    ) {
      apex = candidate;
    }
  }

  const yAt = (s: Segment, x: number): number | null => {
    const dx = s[1].x - s[0].x;
    if (Math.abs(dx) < 1e-9) return null;
    return s[0].y + ((s[1].y - s[0].y) * (x - s[0].x)) / dx;
  };
  const slope = (s: Segment): number => {
    const dx = s[1].x - s[0].x;
    // Positive slope means rising price (screen y decreases).
    return Math.abs(dx) < 1e-9 ? 0 : -(s[1].y - s[0].y) / dx;
  };

  const mid = (startX + endX) / 2;
  const y1 = yAt(first, mid);
  const y2 = yAt(second, mid);
  const firstIsUpper = y1 != null && y2 != null ? y1 <= y2 : p0.y <= p1.y;
  const upper = firstIsUpper ? first : second;
  const lower = firstIsUpper ? second : first;
  const us = slope(upper);
  const ls = slope(lower);
  const flat = 0.08;
  let classification = "Triangle Pattern";
  if (Math.abs(us) <= flat && ls > flat) classification = "Ascending Triangle";
  else if (Math.abs(ls) <= flat && us < -flat) classification = "Descending Triangle";
  else if (us < -flat && ls > flat) classification = "Symmetrical Triangle";
  else if (us > flat && ls < -flat) classification = "Expanding Triangle";

  if (apex) {
    return {
      boundaries: [
        [p0, apex],
        [p1, apex],
      ],
      polygon: [p0, apex, p1],
      apex,
      classification,
    };
  }
  const upperEnd = yAt(upper, endX);
  const lowerEnd = yAt(lower, endX);
  return {
    boundaries: [
      [upper[0], upperEnd == null ? upper[1] : { x: endX, y: upperEnd }],
      [lower[0], lowerEnd == null ? lower[1] : { x: endX, y: lowerEnd }],
    ],
    polygon: [
      upper[0],
      upperEnd == null ? upper[1] : { x: endX, y: upperEnd },
      lowerEnd == null ? lower[1] : { x: endX, y: lowerEnd },
      lower[0],
    ],
    apex: null,
    classification,
  };
}

/** Initial equal-sided corner, preserving the direction chosen by the user. */
export function fixedGannInitialCorner(a: ScreenPoint, b: ScreenPoint): ScreenPoint {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return {
    x: a.x + (dx < 0 ? -1 : 1) * side,
    y: a.y + (dy > 0 ? 1 : -1) * side,
  };
}

export const FIXED_GANN_LEVELS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1] as const;

/** Grid remains attached to the stored price/time corners. */
export function fixedGannGeometry(a: ScreenPoint, b: ScreenPoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  const grid: Segment[] = [];
  for (const level of FIXED_GANN_LEVELS) {
    grid.push([
      { x: a.x + dx * level, y: a.y },
      { x: a.x + dx * level, y: b.y },
    ]);
    grid.push([
      { x: a.x, y: a.y + dy * level },
      { x: b.x, y: a.y + dy * level },
    ]);
  }
  const diagonals: Segment[] = [
    [a, b],
    [{ x: a.x, y: b.y }, { x: b.x, y: a.y }],
  ];
  const fans: Segment[] = [
    [a, { x: b.x, y: a.y + dy * 0.5 }],
    [a, { x: a.x + dx * 0.5, y: b.y }],
  ];
  const arcs: ScreenPoint[][] = [0.25, 0.5, 0.75, 1].map((level) =>
    Array.from({ length: 17 }, (_, i) => {
      const angle = (Math.PI / 2) * (i / 16);
      return {
        x: a.x + dx * level * Math.cos(angle),
        y: a.y + dy * level * Math.sin(angle),
      };
    }),
  );
  return { x0, x1, y0, y1, grid, diagonals, fans, arcs };
}

export function horizontalArrowPoints(
  anchor: ScreenPoint,
  direction: "left" | "right",
): ScreenPoint[] {
  const s = direction === "left" ? -1 : 1;
  // The tip of the arrow marks the clicked point.
  const local: [number, number][] = [
    [0, 0],
    [-11, -9],
    [-11, -3.5],
    [-24, -3.5],
    [-24, 3.5],
    [-11, 3.5],
    [-11, 9],
  ];
  return local.map(([x, y]) => ({ x: anchor.x + s * x, y: anchor.y + y }));
}
