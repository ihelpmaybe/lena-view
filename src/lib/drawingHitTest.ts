/**
 * Helper routines for screen-space drawing hit-testing (polylines, channels, triangles, segments).
 */
import { FIB_LEVELS, type ScreenPoint } from "../chart/types.ts";
import { parsePatternDrawingText } from "./patternTools.ts";
import {
  disjointChannelRails,
  flatTopChannelRails,
  parseChannelVariant,
  parsePitchforkVariant,
} from "./channelTools.ts";
import {
  cyclicLinesScreenLineYs,
  distSqToSegment,
  fibChannelRailPoint,
  fibCirclesMaxRadius,
  parallelChannelOffset,
  pitchforkTineSegments,
  timeCycleScreenLineXs,
} from "./drawingGeometry.ts";

export const HIT_PX = 10;

export function isPointFinite(pt: ScreenPoint): boolean {
  return Number.isFinite(pt.x) && Number.isFinite(pt.y);
}

export function pointInTri(
  p: ScreenPoint,
  t: ScreenPoint,
  u: ScreenPoint,
  v: ScreenPoint,
): boolean {
  const sign = (p1: ScreenPoint, p2: ScreenPoint, p3: ScreenPoint) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  if (Math.abs(sign(t, u, v)) < 1e-6) return false;
  const d1 = sign(p, t, u);
  const d2 = sign(p, u, v);
  const d3 = sign(p, v, t);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

export function hitTestSegments(
  p: ScreenPoint,
  segments: [ScreenPoint, ScreenPoint][],
  thresh: number,
): boolean {
  for (const [s0, s1] of segments) {
    if (distSqToSegment(p, s0, s1) <= thresh) return true;
  }
  return false;
}

export function hitTestPolylineDrawing(
  p: ScreenPoint,
  a: ScreenPoint,
  b: ScreenPoint,
  thresh: number,
  screenVerts?: ScreenPoint[],
  text?: string,
): boolean {
  const verts = screenVerts && screenVerts.length >= 2 ? screenVerts : [a, b];
  for (let i = 0; i < verts.length - 1; i++) {
    if (distSqToSegment(p, verts[i]!, verts[i + 1]!) <= thresh) return true;
  }
  const pattern = parsePatternDrawingText(text);
  if (pattern?.tool === "headShoulders") {
    if (verts.length >= 7) {
      if (distSqToSegment(p, verts[2]!, verts[4]!) <= thresh) return true;
    } else if (verts.length >= 4) {
      if (distSqToSegment(p, verts[1]!, verts[3]!) <= thresh) return true;
    }
  }
  if (pattern?.tool === "timeCycles" && verts.length >= 2) {
    for (const lx of timeCycleScreenLineXs(verts[0]!, verts[1]!)) {
      if (Math.abs(p.x - lx) <= HIT_PX) return true;
    }
    return distSqToSegment(p, verts[0]!, verts[1]!) <= thresh;
  }
  if (pattern?.tool === "cyclicLines" && verts.length >= 2) {
    for (const ly of cyclicLinesScreenLineYs(verts[0]!, verts[1]!)) {
      if (Math.abs(p.y - ly) <= HIT_PX) return true;
    }
    return distSqToSegment(p, verts[0]!, verts[1]!) <= thresh;
  }
  return false;
}

export function hitTestParallelChannel(
  p: ScreenPoint,
  a: ScreenPoint,
  b: ScreenPoint,
  thresh: number,
  screenVerts?: ScreenPoint[],
  text?: string,
): boolean {
  const chVar = parseChannelVariant(text);
  const verts = screenVerts && screenVerts.length >= 2 ? screenVerts : null;
  if (chVar === "disjoint" && verts && verts.length >= 4) {
    const rails = disjointChannelRails(verts);
    if (!rails) return false;
    return (
      distSqToSegment(p, rails[0][0], rails[0][1]) <= thresh ||
      distSqToSegment(p, rails[1][0], rails[1][1]) <= thresh
    );
  }
  if (chVar === "flatTop" && verts && verts.length >= 3) {
    const [sa, sb, sc] = verts;
    const rails = flatTopChannelRails(sa!, sb!, sc!);
    return (
      distSqToSegment(p, rails[0][0], rails[0][1]) <= thresh ||
      distSqToSegment(p, rails[1][0], rails[1][1]) <= thresh
    );
  }
  if (!verts || verts.length < 3) return distSqToSegment(p, a, b) <= thresh;
  const [sa, sb, sc] = verts;
  const off = parallelChannelOffset(sa!, sb!, sc!);
  const a2 = { x: sa!.x + off.x, y: sa!.y + off.y };
  const b2 = { x: sb!.x + off.x, y: sb!.y + off.y };
  return distSqToSegment(p, sa!, sb!) <= thresh || distSqToSegment(p, a2, b2) <= thresh;
}

export function hitTestFibExt(
  p: ScreenPoint,
  a: ScreenPoint,
  b: ScreenPoint,
  thresh: number,
  screenVerts?: ScreenPoint[],
): boolean {
  const verts = screenVerts && screenVerts.length >= 3 ? screenVerts : null;
  if (!verts) return distSqToSegment(p, a, b) <= thresh;
  const [sa, sb, sc] = verts;
  if (distSqToSegment(p, sa!, sb!) <= thresh) return true;
  if (distSqToSegment(p, sb!, sc!) <= thresh) return true;
  const leg = sb!.y - sa!.y;
  const x0 = Math.min(sa!.x, sb!.x, sc!.x) - 24;
  for (const lv of [0, 0.618, 1, 1.618, 2.618]) {
    const fy = sc!.y + leg * lv;
    if (Math.abs(p.y - fy) <= HIT_PX && p.x >= x0) return true;
  }
  return false;
}

export function hitTestFibChannel(
  p: ScreenPoint,
  a: ScreenPoint,
  b: ScreenPoint,
  thresh: number,
  screenVerts?: ScreenPoint[],
): boolean {
  const verts = screenVerts && screenVerts.length >= 3 ? screenVerts : null;
  if (!verts) return distSqToSegment(p, a, b) <= thresh;
  const [sa, sb, sc] = verts;
  const off = parallelChannelOffset(sa!, sb!, sc!);
  for (const lv of FIB_LEVELS) {
    const la = fibChannelRailPoint(sa!, sb!, off, lv, "a");
    const lb = fibChannelRailPoint(sa!, sb!, off, lv, "b");
    if (distSqToSegment(p, la, lb) <= thresh) return true;
  }
  return false;
}

export function hitTestPitchfork(
  p: ScreenPoint,
  a: ScreenPoint,
  b: ScreenPoint,
  thresh: number,
  screenVerts?: ScreenPoint[],
  text?: string,
): boolean {
  const verts = screenVerts && screenVerts.length >= 3 ? screenVerts : null;
  if (!verts) return distSqToSegment(p, a, b) <= thresh;
  const [p0, p1, p2] = verts;
  const tines = pitchforkTineSegments(p0!, p1!, p2!, parsePitchforkVariant(text));
  return (
    distSqToSegment(p, tines.median[0], tines.median[1]) <= thresh ||
    distSqToSegment(p, tines.upper[0], tines.upper[1]) <= thresh ||
    distSqToSegment(p, tines.lower[0], tines.lower[1]) <= thresh
  );
}

export function hitTestFibCirclesOrArcs(
  isArcs: boolean,
  p: ScreenPoint,
  a: ScreenPoint,
  b: ScreenPoint,
  thresh: number,
): boolean {
  const rMax = fibCirclesMaxRadius(a, b);
  if (rMax < 1e-3) return distSqToSegment(p, a, b) <= thresh;
  const dist = Math.hypot(p.x - a.x, p.y - a.y);
  for (const lv of FIB_LEVELS) {
    if (lv < 1e-6) continue;
    if (Math.abs(dist - lv * rMax) <= HIT_PX) return true;
  }
  if (isArcs && dist <= rMax + HIT_PX) {
    const ang0 = Math.atan2(b.y - a.y, b.x - a.x);
    const ang = Math.atan2(p.y - a.y, p.x - a.x);
    const twoPi = Math.PI * 2;
    const diff = (((ang - ang0) % twoPi) + twoPi) % twoPi;
    if (diff <= Math.PI / 2 + 0.12 || diff >= twoPi - 0.12) return true;
  }
  return distSqToSegment(p, a, b) <= thresh;
}
