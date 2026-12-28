import {
  cyclicLinesScreenLineYs,
  sectorSvgPath,
  sineLineScreenPoints,
  timeCycleScreenLineXs,
} from "../lib/drawings";
import { parseFreehandStroke } from "../lib/freehandStroke";
import { patternRatioLabels, patternShowsRatios } from "../lib/patternRatios";
import { parsePatternDrawingText } from "../lib/patternTools";
import {
  arcSvgPath,
  curveSvgPath,
  doubleCurveSvgPath,
  rotatedRectCorners,
  rotatedRectPolygonAttr,
} from "../lib/shapeGeometry";
import type { ChartPoint, ScreenPoint } from "./types";
import {
  finitePoints,
  isFinitePoint,
  pointsAttr,
  type DrawingRenderBase,
} from "./drawingLayerShared";

export function RectNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const w = Math.abs(b.x - a.x);
  const h = Math.abs(b.y - a.y);
  return (
    <g opacity={opacity} {...hit}>
      <rect x={x} y={y} width={w} height={h} fill="transparent" stroke="transparent" strokeWidth={12} />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="rgba(124,77,255,0.1)"
        stroke={color}
        strokeWidth={sw}
        pointerEvents="none"
      />
    </g>
  );
}

export function RotatedRectNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const corners = finitePoints(rotatedRectCorners(a, b));
  if (corners.length < 4) return null;
  const poly = rotatedRectPolygonAttr(corners);
  return (
    <g opacity={opacity} {...hit}>
      <polygon points={poly} fill="transparent" stroke="transparent" strokeWidth={12} />
      <polygon
        points={poly}
        fill="rgba(124,77,255,0.1)"
        stroke={color}
        strokeWidth={sw}
        pointerEvents="none"
      />
    </g>
  );
}

export function CurveShapeNode({
  kind,
  a,
  b,
  color,
  sw,
  opacity,
  hit,
}: DrawingRenderBase & { kind: "curve" | "arc" | "doubleCurve" }) {
  const d =
    kind === "curve"
      ? curveSvgPath(a, b)
      : kind === "arc"
        ? arcSvgPath(a, b)
        : doubleCurveSvgPath(a, b);
  return (
    <g opacity={opacity} {...hit}>
      <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
      <path d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" pointerEvents="none" />
    </g>
  );
}

export function EllipseNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const rx = Math.abs(b.x - a.x) / 2;
  const ry = Math.abs(b.y - a.y) / 2;
  return (
    <g opacity={opacity} {...hit}>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="transparent" stroke="transparent" strokeWidth={12} />
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="rgba(124,77,255,0.1)"
        stroke={color}
        strokeWidth={sw}
        pointerEvents="none"
      />
    </g>
  );
}

export function TriangleNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const midX = (a.x + b.x) / 2;
  const points = `${midX},${Math.min(a.y, b.y)} ${b.x},${Math.max(a.y, b.y)} ${a.x},${Math.max(a.y, b.y)}`;
  return (
    <polygon
      points={points}
      fill="rgba(124,77,255,0.1)"
      stroke={color}
      strokeWidth={sw}
      opacity={opacity}
      {...hit}
    />
  );
}

export function PolylinePatternNode({
  a,
  b,
  vertices,
  chartVertices,
  color,
  sw,
  opacity,
  selected,
  text,
  hit,
  directed,
  draft,
}: DrawingRenderBase & {
  vertices?: ScreenPoint[];
  chartVertices?: ChartPoint[];
  text?: string;
  directed?: boolean;
  draft?: boolean;
}) {
  const pts = vertices && vertices.length >= 2 ? vertices : [a, b];
  const flat = pointsAttr(pts);
  const pattern = parsePatternDrawingText(text);
  const labels = pattern?.labels ?? [];
  const hsNeck =
    pattern?.tool === "headShoulders"
      ? pts.length >= 7
        ? [pts[2], pts[4]]
        : pts.length >= 4
          ? [pts[1], pts[3]]
          : null
      : null;
  const ratioLabs =
    pattern && patternShowsRatios(pattern.tool) && chartVertices && chartVertices.length >= 3
      ? patternRatioLabels(pattern.tool, chartVertices, pts).filter((lab) =>
          Number.isFinite(lab.x) && Number.isFinite(lab.y),
        )
      : [];
  const timeCycleXs =
    pattern?.tool === "timeCycles" && pts.length >= 2
      ? timeCycleScreenLineXs(pts[0], pts[1]).filter(Number.isFinite)
      : null;
  const cyclicYs =
    pattern?.tool === "cyclicLines" && pts.length >= 2
      ? cyclicLinesScreenLineYs(pts[0], pts[1]).filter(Number.isFinite)
      : null;

  return (
    <g opacity={opacity} {...hit}>
      {cyclicYs && (
        <>
          {cyclicYs.map((ly, i) => (
            <line
              key={`cl-h-${i}`}
              x1={0}
              y1={ly}
              x2="100%"
              y2={ly}
              stroke="transparent"
              strokeWidth={12}
            />
          ))}
          {cyclicYs.map((ly, i) => (
            <line
              key={`cl-v-${i}`}
              x1={0}
              y1={ly}
              x2="100%"
              y2={ly}
              stroke={color}
              strokeWidth={1}
              strokeDasharray="4 4"
              opacity={0.9}
              pointerEvents="none"
            />
          ))}
          <line
            x1={pts[0].x}
            y1={pts[0].y}
            x2={pts[1].x}
            y2={pts[1].y}
            stroke={color}
            strokeWidth={sw}
            strokeDasharray="6 4"
            opacity={0.75}
            pointerEvents="none"
          />
        </>
      )}
      {timeCycleXs && (
        <>
          {timeCycleXs.map((lx, i) => (
            <line
              key={`tc-${i}`}
              x1={lx}
              y1={0}
              x2={lx}
              y2="100%"
              stroke="transparent"
              strokeWidth={12}
            />
          ))}
          {timeCycleXs.map((lx, i) => (
            <line
              key={`tc-v-${i}`}
              x1={lx}
              y1={0}
              x2={lx}
              y2="100%"
              stroke={color}
              strokeWidth={1}
              strokeDasharray="4 4"
              opacity={0.9}
              pointerEvents="none"
            />
          ))}
          <line
            x1={pts[0].x}
            y1={pts[0].y}
            x2={pts[1].x}
            y2={pts[1].y}
            stroke={color}
            strokeWidth={sw}
            strokeDasharray="6 4"
            opacity={0.75}
            pointerEvents="none"
          />
        </>
      )}
      {!timeCycleXs && !cyclicYs && (
        <polyline points={flat} fill="none" stroke="transparent" strokeWidth={14} />
      )}
      {!timeCycleXs && !cyclicYs && (
        <polyline
          points={flat}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {directed && pts.length >= 2 && (() => {
        const end = pts[pts.length - 1]!;
        const prev = pts[pts.length - 2]!;
        const angle = Math.atan2(end.y - prev.y, end.x - prev.x);
        const size = 10 + sw;
        const p1 = { x: end.x - size * Math.cos(angle - 0.45), y: end.y - size * Math.sin(angle - 0.45) };
        const p2 = { x: end.x - size * Math.cos(angle + 0.45), y: end.y - size * Math.sin(angle + 0.45) };
        return <polygon data-path-arrow="true" points={pointsAttr([end, p1, p2])} fill={color} pointerEvents="none" />;
      })()}
      {draft && !pattern &&
        pts.slice(0, -1).map((p, i) => (
          <circle
            key={`draft-${i}`}
            cx={p.x}
            cy={p.y}
            r={i === 0 && !directed && pts.length >= 4 ? 5 : 3}
            fill={i === 0 && !directed && pts.length >= 4 ? "none" : "#fff"}
            stroke={color}
            strokeWidth={1.5}
            pointerEvents="none"
          />
        ))}
      {hsNeck && isFinitePoint(hsNeck[0]) && isFinitePoint(hsNeck[1]) && (
        <line
          x1={hsNeck[0].x}
          y1={hsNeck[0].y}
          x2={hsNeck[1].x}
          y2={hsNeck[1].y}
          stroke={color}
          strokeWidth={1}
          strokeDasharray="5 4"
          opacity={0.85}
          pointerEvents="none"
        />
      )}
      {labels.slice(0, pts.length).map((lab, i) => (
        <text
          key={`lbl-${i}`}
          x={pts[i].x + 6}
          y={pts[i].y - 6}
          fill="#d1d4dc"
          fontSize="10"
          fontWeight={600}
          pointerEvents="none"
        >
          {lab}
        </text>
      ))}
      {ratioLabs.map((lab, i) => (
        <text
          key={`ratio-${i}`}
          x={lab.x}
          y={lab.y}
          fill="#f0b90b"
          fontSize="9"
          fontWeight={600}
          textAnchor="middle"
          pointerEvents="none"
        >
          {lab.text}
        </text>
      ))}
      {selected &&
        pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={3.5} fill="#fff" stroke={color} />
        ))}
    </g>
  );
}

export function FreehandHighlightNode({
  a,
  b,
  vertices,
  color,
  opacity,
  text,
  hit,
}: DrawingRenderBase & { vertices?: ScreenPoint[]; text?: string }) {
  const pts = vertices && vertices.length >= 2 ? vertices : [a, b];
  const flat = pointsAttr(pts);
  const stroke = parseFreehandStroke(text);
  const strokeColor = stroke.kind === "brush" ? color || "#7c4dff" : "rgba(240,185,11,1)";
  const strokeWidth = Number.isFinite(stroke.width) && stroke.width > 0 ? stroke.width : 8;
  const hitW = Math.max(14, strokeWidth + 6);
  return (
    <g opacity={opacity} {...hit}>
      <polyline points={flat} fill="none" stroke="transparent" strokeWidth={hitW} />
      <polyline
        points={flat}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeOpacity={Number.isFinite(stroke.opacity) ? stroke.opacity : 0.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        pointerEvents="none"
      />
    </g>
  );
}

export function SineLineNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const wave = finitePoints(sineLineScreenPoints(a, b));
  if (wave.length < 2) return null;
  const flat = pointsAttr(wave);
  return (
    <g opacity={opacity} {...hit}>
      <polyline points={flat} fill="none" stroke="transparent" strokeWidth={12} />
      <polyline
        points={flat}
        fill="none"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

export function SectorNode({ a, b, color, sw, opacity, selected, hit }: DrawingRenderBase) {
  const d = sectorSvgPath(a, b);
  const r = Math.hypot(b.x - a.x, b.y - a.y);
  return (
    <g opacity={opacity} {...hit}>
      <path d={d} fill="rgba(124,77,255,0.14)" stroke={color} strokeWidth={sw} />
      <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
      {selected && Number.isFinite(r) && (
        <text x={a.x + r * 0.45} y={a.y - 8} fill="#b2b5be" fontSize={10} pointerEvents="none">
          sector
        </text>
      )}
    </g>
  );
}
