import type { Drawing, ScreenPoint } from "../chart/types.ts";

const CELL = 72;
const MAX_CELLS_PER_DRAWING = 256;

type Projected = { a: ScreenPoint; b: ScreenPoint; verts?: ScreenPoint[] };

function bboxOf(pr: Projected): { x0: number; y0: number; x1: number; y1: number } | null {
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
    const pr = project(drawings[i]!);
    if (!pr) continue;
    const box = bboxOf(pr);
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