/**
 * Drawing helpers — session scope only (React desk state; no cloud sync).
 * Chart coordinates: time + price on `Drawing` from `../chart/types`.
 */
import {
  FIB_LEVELS,
  type Drawing,
  type DrawingKind,
  type ScreenPoint,
} from "../chart/types.ts";
import { parsePatternDrawingText } from "./patternTools.ts";
import { circleGeometry, trianglePatternGeometry } from "./dedicatedShapes.ts";
import { forecastCone, forecastVariant } from "./forecastGeometry.ts";
import {
  annotationObjectTreeLabel,
  parseAnnotationText,
} from "./annotationTools.ts";
import {
  arcScreenSamples,
  curveScreenSamples,
  doubleCurveScreenSamples,
  hitTestPolylinePath,
  hitTestRotatedRect,
} from "./shapeGeometry.ts";
import {
  SPATIAL_INDEX_MIN_DRAWINGS,
  spatialPickCandidates,
} from "./drawingSpatialIndex.ts";
import {
  channelVariantLabel,
  fibTimeVariantLabel,
  parseChannelVariant,
  parseFibTimeVariant,
  parsePitchforkVariant,
  pitchforkVariantLabel,
} from "./channelTools.ts";
import {
  distSqToSegment,
  fibSpeedFanSegments,
  fibSpiralScreenPoints,
  fibTimeScreenLineXs,
  fibWedgeSegments,
  gannBoxGridLines,
  gannFanSegments,
  pitchfanFanSegments,
  segmentAt,
  sineLineScreenPoints,
} from "./drawingGeometry.ts";
import {
  HIT_PX,
  hitTestFibChannel,
  hitTestFibCirclesOrArcs,
  hitTestFibExt,
  hitTestParallelChannel,
  hitTestPitchfork,
  hitTestPolylineDrawing,
  hitTestSegments,
  isPointFinite,
  pointInTri,
} from "./drawingHitTest.ts";

export type { Drawing, DrawingKind } from "../chart/types.ts";
export {
  FIB_EXTENSION_LEVELS,
  FIB_LEVELS,
  newDrawingId,
} from "../chart/types.ts";
export {
  ARROW_ONE_CLICK_TOOL_IDS,
  CLICK_DRAG_CANCEL_PX,
  DRAWING_SESSION_NOTE,
  FREEHAND_DRAW_TOOLS,
  FREEHAND_SAMPLE_PX,
  ONE_CLICK_DRAW_KINDS,
  P0_DRAW_TOOLS,
  PICK_DRAW_TOOLS,
  POLYLINE_DRAW_KINDS,
  THREE_CLICK_DRAW_KINDS,
  TWO_CLICK_SHAPE_KINDS,
  arrowMarkerVariant,
  clickWasDrag,
  cloneDrawing,
  defaultAnnotationText,
  drawingVertices,
  formatMeasurePriceDelta,
  horzSecondAnchor,
  isArrowOneClickTool,
  isCalloutTool,
  isFreehandDrawTool,
  isOneClickDrawKind,
  isPickDrawTool,
  isPolylineDrawKind,
  isThreeClickDrawKind,
  measureRangeStats,
  offsetDrawing,
  vertSecondAnchor,
  type MeasureRangeStats,
  type OneClickDrawKind,
  type PolylineDrawKind,
  type ThreeClickDrawKind,
} from "./drawingTools.ts";
export {
  FIB_TIME_LEVELS,
  GANN_FAN_RATIOS,
  cyclicLinesScreenLineYs,
  distSqToSegment,
  fibChannelRailPoint,
  fibCirclesMaxRadius,
  fibExtensionPrice,
  fibSpeedArcsSvgPaths,
  fibSpeedFanSegments,
  fibSpiralScreenPoints,
  fibTimeScreenLineXs,
  fibTimezoneScreenLineXs,
  fibWedgeSegments,
  gannBoxGridLines,
  gannFanSegments,
  parallelChannelOffset,
  pitchfanFanSegments,
  pitchforkTineSegments,
  sectorSvgPath,
  segmentAt,
  sineLineScreenPoints,
  timeCycleScreenLineXs,
  trendAngleDegrees,
  trendBasedFibTimeScreenLineXs,
  type PitchforkTines,
} from "./drawingGeometry.ts";

/** Tool ids that place a single-click text annotation (not two-click trend). */
export const TEXT_ANNOTATION_TOOL_IDS = [
  "text",
  "note",
  "anchoredText",
  "priceNote",
  "signpost",
  "emoji",
  "sticker",
  "icon",
] as const;

export function isTextAnnotationTool(tool: string): boolean {
  return (TEXT_ANNOTATION_TOOL_IDS as readonly string[]).includes(tool);
}

type DrawProject = (
  d: Drawing,
) => { a: ScreenPoint; b: ScreenPoint; verts?: ScreenPoint[] } | null;

/** Top-most drawing under overlay `(x,y)` pixels. */
export function pickDrawingAt(
  drawings: Drawing[],
  x: number,
  y: number,
  project: DrawProject,
): string | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const indexed =
    drawings.length > SPATIAL_INDEX_MIN_DRAWINGS
      ? [...new Set(spatialPickCandidates(drawings, x, y, project))].sort((a, b) => b - a)
      : null;
  const scan =
    indexed !== null
      ? indexed
      : Array.from({ length: drawings.length }, (_, k) => drawings.length - 1 - k);
  for (const i of scan) {
    const d = drawings[i]!;
    if (d.hidden) continue;
    const pr = project(d);
    if (!pr) continue;
    if (hitTestDrawing(d.kind, pr.a, pr.b, x, y, pr.verts, d.text)) return d.id;
  }
  return null;
}

const ARROW_MARKER_TEXT = new Set(["marker", "up", "down", "flag"]);

/** Whether `(x,y)` in overlay pixels hits a placed drawing (screen-projected anchors). */
export function hitTestDrawing(
  kind: DrawingKind,
  a: ScreenPoint,
  b: ScreenPoint,
  x: number,
  y: number,
  screenVerts?: ScreenPoint[],
  text?: string,
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !isPointFinite(a) || !isPointFinite(b)) {
    return false;
  }
  const p = { x, y };
  const thresh = HIT_PX * HIT_PX;

  const forecast = forecastVariant(kind, text);
  if (forecast === "forecast") {
    const cone = forecastCone(a, b);
    return (
      distSqToSegment(p, a, b) <= thresh ||
      (cone.length === 3 && pointInTri(p, cone[0]!, cone[1]!, cone[2]!))
    );
  }
  if (forecast === "projection") {
    const v = screenVerts && screenVerts.length >= 2 ? screenVerts : [a, b];
    if (distSqToSegment(p, v[0]!, v[1]!) <= thresh) return true;
    if (v.length >= 6) {
      if (distSqToSegment(p, v[1]!, v[2]!) <= thresh) return true;
      if (distSqToSegment(p, v[2]!, v[4]!) <= thresh) return true;
      for (let i = 3; i < v.length; i++) {
        const q = v[i]!;
        if (distSqToSegment(p, { x: q.x - 12, y: q.y }, { x: q.x + 32, y: q.y }) <= thresh) {
          return true;
        }
      }
    }
    return false;
  }
  if (kind === "barsPattern" || forecast === "ghostFeed") {
    if (!screenVerts) return distSqToSegment(p, a, b) <= thresh;
    for (let i = 0; i + 1 < screenVerts.length; i += 2) {
      if (distSqToSegment(p, screenVerts[i]!, screenVerts[i + 1]!) <= thresh) return true;
    }
    return false;
  }
  if (kind === "circle") {
    const c = circleGeometry(a, b);
    return Math.hypot(x - c.cx, y - c.cy) <= c.r + HIT_PX;
  }
  if (kind === "trianglePattern") {
    const v = screenVerts && screenVerts.length >= 2 ? screenVerts : [a, b];
    const g = trianglePatternGeometry(v);
    if (hitTestSegments(p, g.boundaries, thresh)) return true;
    for (let i = 0; i + 1 < v.length; i++) {
      if (distSqToSegment(p, v[i]!, v[i + 1]!) <= thresh) return true;
    }
    const poly = g.polygon;
    for (let i = 1; i + 1 < poly.length; i++) {
      if (pointInTri(p, poly[0]!, poly[i]!, poly[i + 1]!)) return true;
    }
    return false;
  }
  if (kind === "gannSquareFixed") {
    return (
      x >= Math.min(a.x, b.x) - HIT_PX &&
      x <= Math.max(a.x, b.x) + HIT_PX &&
      y >= Math.min(a.y, b.y) - HIT_PX &&
      y <= Math.max(a.y, b.y) + HIT_PX
    );
  }
  if (kind === "arrow" && (text === "left" || text === "right")) {
    const dx = text === "left" ? x - a.x : a.x - x;
    return dx >= -HIT_PX && dx <= 24 + HIT_PX && Math.abs(y - a.y) <= 9 + HIT_PX;
  }
  if (kind === "arrow" && text && ARROW_MARKER_TEXT.has(text)) {
    const ex = p.x - a.x;
    const ey = p.y - a.y;
    return ex * ex + ey * ey <= (HIT_PX + 6) * (HIT_PX + 6);
  }
  if (kind === "callout") {
    const label = text ?? "Callout";
    const w = Math.min(280, Math.max(48, label.length * 7.2 + 16));
    const bx = b.x - 2;
    const by = b.y - 16;
    if (x >= bx && x <= bx + w && y >= by && y <= by + 22) return true;
    return distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "polyline" || kind === "path") {
    return hitTestPolylineDrawing(p, a, b, thresh, screenVerts, text);
  }
  if (kind === "horz") {
    return Math.abs(y - a.y) <= HIT_PX && x >= Math.min(a.x, b.x) - HIT_PX && x <= Math.max(a.x, b.x) + HIT_PX;
  }
  if (kind === "horzRay") return Math.abs(y - a.y) <= HIT_PX && x >= a.x - HIT_PX;
  if (kind === "anchoredVwap") {
    const v = screenVerts?.length ? screenVerts : [a];
    const first = v[0]!;
    if ((x - first.x) ** 2 + (y - first.y) ** 2 <= Math.max(thresh, 64)) return true;
    return hitTestPolylinePath(p, v, thresh);
  }
  if (kind === "vert" || kind === "tweet" || kind === "vpAnchored") return Math.abs(x - a.x) <= HIT_PX;
  if (kind === "crossLine") return Math.abs(x - a.x) <= HIT_PX || Math.abs(y - a.y) <= HIT_PX;
  if (kind === "ray") return distSqToSegment(p, a, segmentAt(a, b, false)[1]) <= thresh;
  if (kind === "extended") {
    const [p0, p1] = segmentAt(a, b, true);
    return distSqToSegment(p, p0, p1) <= thresh;
  }
  if (kind === "fib") {
    if (distSqToSegment(p, a, b) <= thresh) return true;
    for (const lv of FIB_LEVELS) {
      const fy = a.y + (b.y - a.y) * lv;
      if (Math.abs(y - fy) <= HIT_PX && x >= Math.min(a.x, b.x) - 24) return true;
    }
    return false;
  }
  if (kind === "fibExt") return hitTestFibExt(p, a, b, thresh, screenVerts);
  if (kind === "rotatedRect") return hitTestRotatedRect(p, a, b, HIT_PX);
  if (kind === "curve") return hitTestPolylinePath(p, curveScreenSamples(a, b), thresh);
  if (kind === "arc") return hitTestPolylinePath(p, arcScreenSamples(a, b), thresh);
  if (kind === "doubleCurve") return hitTestPolylinePath(p, doubleCurveScreenSamples(a, b), thresh);
  if (kind === "rect" || kind === "measure" || kind === "vpFixed") {
    return (
      x >= Math.min(a.x, b.x) - HIT_PX &&
      x <= Math.max(a.x, b.x) + HIT_PX &&
      y >= Math.min(a.y, b.y) - HIT_PX &&
      y <= Math.max(a.y, b.y) + HIT_PX
    );
  }
  if (kind === "ellipse") {
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const rx = Math.abs(b.x - a.x) / 2 + HIT_PX;
    const ry = Math.abs(b.y - a.y) / 2 + HIT_PX;
    if (rx < 1 || ry < 1) return (x - cx) ** 2 + (y - cy) ** 2 <= thresh;
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  }
  if (kind === "triangle") {
    const t0 = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) };
    const t1 = { x: b.x, y: Math.max(a.y, b.y) };
    const t2 = { x: a.x, y: Math.max(a.y, b.y) };
    if (
      distSqToSegment(p, t0, t1) <= thresh ||
      distSqToSegment(p, t1, t2) <= thresh ||
      distSqToSegment(p, t2, t0) <= thresh
    ) {
      return true;
    }
    return pointInTri(p, t0, t1, t2);
  }
  if (kind === "text") {
    const variant = parseAnnotationText(text)?.variant ?? (text === "Note" ? "note" : "text");
    if (variant === "signpost") return x >= a.x - 8 && x <= a.x + 200 && y >= a.y - 64 && y <= a.y + 12;
    if (variant === "anchoredText") return x >= a.x - 6 && x <= a.x + 220 && y >= a.y - 22 && y <= a.y + 28;
    return x >= a.x - 6 && x <= a.x + 220 && y >= a.y - 22 && y <= a.y + 8;
  }
  if (kind === "parallel") return hitTestParallelChannel(p, a, b, thresh, screenVerts, text);
  if (kind === "fibChannel") return hitTestFibChannel(p, a, b, thresh, screenVerts);
  if (kind === "pitchfork") return hitTestPitchfork(p, a, b, thresh, screenVerts, text);
  if (kind === "fibCircles" || kind === "fibSpeedArcs") {
    return hitTestFibCirclesOrArcs(kind === "fibSpeedArcs", p, a, b, thresh);
  }
  if (kind === "fibSpeed") {
    return hitTestSegments(p, fibSpeedFanSegments(a, b), thresh) || distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "fibTimezone") {
    for (const lx of fibTimeScreenLineXs(a, b, parseFibTimeVariant(text))) {
      if (Math.abs(p.x - lx) <= HIT_PX) return true;
    }
    return distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "trendAngle" || kind === "info") return distSqToSegment(p, a, b) <= thresh;
  if (kind === "gannFan") {
    return hitTestSegments(p, gannFanSegments(a, b), thresh) || distSqToSegment(p, a, b) <= thresh;
  }
  if (kind === "gannBox" || kind === "gannSquare") {
    if (
      x >= Math.min(a.x, b.x) - HIT_PX &&
      x <= Math.max(a.x, b.x) + HIT_PX &&
      y >= Math.min(a.y, b.y) - HIT_PX &&
      y <= Math.max(a.y, b.y) + HIT_PX
    ) {
      return true;
    }
    return hitTestSegments(p, gannBoxGridLines(a, b, 4, kind === "gannSquare"), thresh);
  }
  if (kind === "pitchfan") {
    const verts = screenVerts && screenVerts.length >= 3 ? screenVerts : null;
    if (!verts) return distSqToSegment(p, a, b) <= thresh;
    return (
      hitTestSegments(p, pitchfanFanSegments(verts[0]!, verts[1]!, verts[2]!), thresh) ||
      distSqToSegment(p, verts[0]!, verts[1]!) <= thresh
    );
  }
  if (kind === "fibWedge") return hitTestSegments(p, fibWedgeSegments(a, b), thresh);
  if (kind === "fibSpiral") return hitTestPolylinePath(p, fibSpiralScreenPoints(a, b, 48), thresh);
  if (kind === "sineLine") return hitTestPolylinePath(p, sineLineScreenPoints(a, b, 32), thresh);
  if (kind === "sector") {
    const dist = Math.hypot(p.x - a.x, p.y - a.y);
    if (dist <= HIT_PX) return true;
    const r = Math.hypot(b.x - a.x, b.y - a.y);
    if (dist > r + HIT_PX) return false;
    const ang = Math.atan2(p.y - a.y, p.x - a.x);
    const ang2 = Math.atan2(b.y - a.y, b.x - a.x);
    return ang >= Math.min(0, ang2) - 0.08 && ang <= Math.max(0, ang2) + 0.08;
  }
  if (kind === "highlight") {
    const verts = screenVerts && screenVerts.length >= 2 ? screenVerts : [a, b];
    return hitTestPolylinePath(p, verts, thresh * 2.5);
  }

  return distSqToSegment(p, a, b) <= thresh;
}

export function drawingLabel(kind: DrawingKind, text?: string): string {
  const forecast = forecastVariant(kind, text);
  if (forecast === "forecast") return "Forecast";
  if (forecast === "projection") return "Projection";
  if (forecast === "ghostFeed") return "Ghost Feed";
  const pattern = parsePatternDrawingText(text);
  if (pattern) return pattern.name;
  const chVar = parseChannelVariant(text);
  if (chVar) return channelVariantLabel(chVar);
  const pfVar = text?.startsWith("lena-pitchfork:") ? parsePitchforkVariant(text) : null;
  if (pfVar && kind === "pitchfork") return pitchforkVariantLabel(pfVar);
  if (kind === "fibTimezone") return fibTimeVariantLabel(parseFibTimeVariant(text));
  if (kind === "highlight") return text?.startsWith("@lena:brush") ? "Brush" : "Highlighter";
  if (kind === "long") {
    return text === "Forecast" || text?.startsWith("Forecast@") ? "Forecast" : "Long Position";
  }
  if (kind === "text") return annotationObjectTreeLabel(text);
  if (kind === "arrow" && text === "left") return "Arrow Mark Left";
  if (kind === "arrow" && text === "right") return "Arrow Mark Right";
  return Object.prototype.hasOwnProperty.call(DRAWING_KIND_LABELS, kind)
    ? DRAWING_KIND_LABELS[kind]!
    : kind;
}

const DRAWING_KIND_LABELS: Partial<Record<DrawingKind, string>> = {
  ray: "Ray",
  extended: "Extended Line",
  horz: "Horizontal Line",
  horzRay: "Horizontal Ray",
  vert: "Vertical Line",
  crossLine: "Cross Line",
  parallel: "Parallel Channel",
  fib: "Fib Retracement",
  fibExt: "Fib Extension",
  fibChannel: "Fib Channel",
  fibCircles: "Fib Circles",
  fibSpiral: "Fib Spiral",
  fibWedge: "Fib Wedge",
  fibSpeedArcs: "Fib Speed Resistance Arcs",
  fibSpeed: "Fib Speed Resistance Fan",
  trendAngle: "Trend Angle",
  info: "Info Line",
  sineLine: "Sine Line",
  sector: "Sector",
  vpFixed: "Fixed Range VP",
  vpAnchored: "Anchored VP",
  anchoredVwap: "Anchored VWAP",
  short: "Short Position",
  pitchfork: "Andrews Pitchfork",
  pitchfan: "Pitchfan",
  gannFan: "Gann Fan",
  gannBox: "Gann Box",
  gannSquare: "Gann Square",
  rect: "Rectangle",
  rotatedRect: "Rotated Rectangle",
  curve: "Curve",
  arc: "Arc",
  doubleCurve: "Double Curve",
  ellipse: "Ellipse",
  circle: "Circle",
  triangle: "Triangle",
  trianglePattern: "Triangle Pattern",
  gannSquareFixed: "Gann Square Fixed",
  trend: "Trend Line",
  polyline: "Polyline",
  path: "Path",
  barsPattern: "Bars Pattern",
  callout: "Callout",
  arrow: "Arrow",
  measure: "Date / Price Range",
};
