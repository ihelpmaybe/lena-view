import type { Drawing, DrawingKind, ScreenPoint } from "../chart/types.ts";

const CELL = 72;
const MAX_CELLS_PER_DRAWING = 256;

type Projected = { a: ScreenPoint; b: ScreenPoint; verts?: ScreenPoint[] };

/** Kinds whose rendered geometry extends far beyond anchor bounding boxes. */
const UNBOUNDED_KINDS = new Set<DrawingKind>([
  "vert",
  "horzRay",
  "crossLine",
  "ray",
  "extended",
  "tweet",
  "vpAnchored",
  "anchoredVwap",
  "pitchfork",
  "pitchfan",
  "gannFan",
  "fibSpeed",
  "fibWedge",
  "fibTimezone",
  "fib",
  "fibExt",
  "trianglePattern",
]);

function isUnboundedDrawing(d: Drawing): boolean {
  if (UNBOUNDED_KINDS.has(d.kind)) return true;
  if (d.kind === "polyline" && (d.text === "lena-pattern:timeCycles" || d.text === "lena-pattern:cyclicLines")) {
    return true;
  }
  return false;
}

function bboxOf(d: Drawing, pr: Projected): { x0: number; y0: number; x1: number; y1: number } | null {
  const pts = pr.verts?.length ? pr.verts : [pr.a, pr.b];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  if (!Number.isFinite(x0) || !Number.isFinite(y0)) return null;
  if (
    d.kind === "circle" ||
    d.kind === "fibCircles" ||
    d.kind === "fibSpeedArcs" ||
    d.kind === "fibSpiral" ||
    d.kind === "sector"
  ) {
    const r = Math.hypot(pr.b.x - pr.a.x, pr.b.y - pr.a.y) * 1.4 + 14;
    x0 = Math.min(x0, pr.a.x - r);
    x1 = Math.max(x1, pr.a.x + r);
    y0 = Math.min(y0, pr.a.y - r);
    y1 = Math.max(y1, pr.a.y + r);
  } else if (d.kind === "text" || d.kind === "callout") {
    x0 = Math.min(x0, pr.a.x - 12, pr.b.x - 12);
    x1 = Math.max(x1, pr.a.x + 280, pr.b.x + 280);
    y0 = Math.min(y0, pr.a.y - 72, pr.b.y - 32);
    y1 = Math.max(y1, pr.a.y + 32, pr.b.y + 32);
  } else if (d.kind === "gannSquare" || d.kind === "rotatedRect" || d.kind === "sineLine") {
    const side = Math.max(x1 - x0, y1 - y0, 32);
    x0 -= side;
    x1 += side;
    y0 -= side;
    y1 += side;
  }
  const pad = 14;
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

function cellKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

/**
 * Screen-space grid index for pick when many drawings are on chart.
 * Returns indices in paint order (bottom → top) for candidates near (x,y).
 */
export function spatialPickCandidates(
  drawings: Drawing[],
  x: number,
  y: number,
  project: (d: Drawing) => Projected | null,
): number[] {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return [];
  const grid = new Map<string, number[]>();
  const largeHits: number[] = [];

  for (let i = 0; i < drawings.length; i++) {
    const d = drawings[i]!;
    if (d.hidden) continue;
    if (isUnboundedDrawing(d)) {
      largeHits.push(i);
      continue;
    }
    const pr = project(d);
    if (!pr) continue;
    const box = bboxOf(d, pr);
    if (!box) continue;
    const { x0, y0, x1, y1 } = box;
    const cx0 = Math.floor(x0 / CELL);
    const cy0 = Math.floor(y0 / CELL);
    const cx1 = Math.floor(x1 / CELL);
    const cy1 = Math.floor(y1 / CELL);
    const cellSpan = (cx1 - cx0 + 1) * (cy1 - cy0 + 1);
    if (!Number.isFinite(cellSpan) || cellSpan > MAX_CELLS_PER_DRAWING) {
      if (x >= x0 - CELL && x <= x1 + CELL && y >= y0 - CELL && y <= y1 + CELL) {
        largeHits.push(i);
      }
      continue;
    }
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const k = cellKey(cx, cy);
        const bucket = grid.get(k);
        if (bucket) bucket.push(i);
        else grid.set(k, [i]);
      }
    }
  }

  const cx = Math.floor(x / CELL);
  const cy = Math.floor(y / CELL);
  const seen = new Set<number>();
  const out: number[] = [];
  for (const i of largeHits) {
    seen.add(i);
    out.push(i);
  }
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const bucket = grid.get(cellKey(cx + dx, cy + dy));
      if (!bucket) continue;
      for (const i of bucket) {
        if (seen.has(i)) continue;
        seen.add(i);
        out.push(i);
      }
    }
  }
  return out;
}

export const SPATIAL_INDEX_MIN_DRAWINGS = 200;