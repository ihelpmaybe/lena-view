import type { ScreenPoint } from "../chart/types";

function distSqToSegment(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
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

/** Four corners: edge A→B with perpendicular height (screen Y grows down). */
export function rotatedRectCorners(a: ScreenPoint, b: ScreenPoint): ScreenPoint[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  let px = -uy;
  let py = ux;
  if (py > 0) {
    px = -px;
    py = -py;
  }
  const h = Math.max(18, len * 0.55);
  return [
    a,
    b,
    { x: b.x + px * h, y: b.y + py * h },
    { x: a.x + px * h, y: a.y + py * h },
  ];
}

export function rotatedRectPolygonAttr(corners: ScreenPoint[]): string {
  return corners.map((p) => `${p.x},${p.y}`).join(" ");
}

/** Quadratic curve A→B with perpendicular bulge. */
export function curveSvgPath(a: ScreenPoint, b: ScreenPoint): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const bulge = len * 0.35;
  const cx = mx - (dy / len) * bulge;
  const cy = my + (dx / len) * bulge;
  return `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
}

/** Circular arc chord A→B. */
export function arcSvgPath(a: ScreenPoint, b: ScreenPoint): string {
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  if (chord < 1) return `M ${a.x} ${a.y}`;
  const r = chord * 0.65;
  return `M ${a.x} ${a.y} A ${r} ${r} 0 0 1 ${b.x} ${b.y}`;
}

/** Cubic S-curve between A and B. */
export function doubleCurveSvgPath(a: ScreenPoint, b: ScreenPoint): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const c1 = { x: a.x + dx * 0.33 - dy * 0.22, y: a.y + dy * 0.33 + dx * 0.22 };
  const c2 = { x: a.x + dx * 0.66 + dy * 0.22, y: a.y + dy * 0.66 - dx * 0.22 };
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`;
}

function sampleQuadratic(a: ScreenPoint, c: ScreenPoint, b: ScreenPoint, steps: number): ScreenPoint[] {
  const n = Number.isFinite(steps) ? Math.max(1, Math.floor(steps)) : 24;
  const pts: ScreenPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push({
      x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
    });
  }
  return pts;
}

function sampleCubic(
  a: ScreenPoint,
  c1: ScreenPoint,
  c2: ScreenPoint,
  b: ScreenPoint,
  steps: number,
): ScreenPoint[] {
  const n = Number.isFinite(steps) ? Math.max(1, Math.floor(steps)) : 28;
  const pts: ScreenPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push({
      x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
      y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
    });
  }
  return pts;
}

export function curveScreenSamples(a: ScreenPoint, b: ScreenPoint, steps = 24): ScreenPoint[] {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const bulge = len * 0.35;
  const cx = mx - (dy / len) * bulge;
  const cy = my + (dx / len) * bulge;
  return sampleQuadratic(a, { x: cx, y: cy }, b, steps);
}

export function doubleCurveScreenSamples(a: ScreenPoint, b: ScreenPoint, steps = 28): ScreenPoint[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const c1 = { x: a.x + dx * 0.33 - dy * 0.22, y: a.y + dy * 0.33 + dx * 0.22 };
  const c2 = { x: a.x + dx * 0.66 + dy * 0.22, y: a.y + dy * 0.66 - dx * 0.22 };
  return sampleCubic(a, c1, c2, b, steps);
}

export function arcScreenSamples(a: ScreenPoint, b: ScreenPoint, steps = 20): ScreenPoint[] {
  const n = Number.isFinite(steps) ? Math.max(1, Math.floor(steps)) : 20;
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  if (!Number.isFinite(chord) || chord < 1) return [a, b];
  const r = chord * 0.65;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = chord / 2;
  const h = Math.sqrt(Math.max(0, r * r - d * d));
  const nx = -dy / chord;
  const ny = dx / chord;
  const cx = mx + nx * h;
  const cy = my + ny * h;
  const a0 = Math.atan2(a.y - cy, a.x - cx);
  const a1 = Math.atan2(b.y - cy, b.x - cx);
  let sweep = a1 - a0;
  if (sweep <= 0) sweep += Math.PI * 2;
  const pts: ScreenPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ang = a0 + sweep * t;
    pts.push({ x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) });
  }
  return pts;
}

export function hitTestPolylinePath(
  p: ScreenPoint,
  verts: ScreenPoint[],
  threshSq: number,
): boolean {
  for (let i = 0; i < verts.length - 1; i++) {
    if (distSqToSegment(p, verts[i], verts[i + 1]) <= threshSq) return true;
  }
  return false;
}

function pointInQuad(p: ScreenPoint, q: ScreenPoint[]): boolean {
  if (q.length < 4) return false;
  const sign = (p1: ScreenPoint, p2: ScreenPoint, p3: ScreenPoint) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const area2 = Math.abs(sign(q[0], q[1], q[2])) + Math.abs(sign(q[0], q[2], q[3]));
  if (area2 < 1e-6) return false;
  const d1 = sign(p, q[0], q[1]);
  const d2 = sign(p, q[1], q[2]);
  const d3 = sign(p, q[2], q[3]);
  const d4 = sign(p, q[3], q[0]);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0 || d4 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0 || d4 > 0;
  return !(hasNeg && hasPos);
}

export function hitTestRotatedRect(
  p: ScreenPoint,
  a: ScreenPoint,
  b: ScreenPoint,
  pad: number,
): boolean {
  const safePad = Number.isFinite(pad) ? Math.max(0, pad) : 0;
  if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) {
    return distSqToSegment(p, a, b) <= safePad * safePad;
  }
  const corners = rotatedRectCorners(a, b);
  const inflated = corners.map((c, i) => {
    const prev = corners[(i + 3) % 4]!;
    const next = corners[(i + 1) % 4]!;
    const ax = c.x - (prev.x + next.x) / 2;
    const ay = c.y - (prev.y + next.y) / 2;
    const al = Math.hypot(ax, ay) || 1;
    return { x: c.x + (ax / al) * safePad, y: c.y + (ay / al) * safePad };
  });
  return pointInQuad(p, inflated);
}