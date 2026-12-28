import {
  circleGeometry,
  FIXED_GANN_LEVELS,
  fixedGannGeometry,
  fixedGannInitialCorner,
  trianglePatternGeometry,
} from "../lib/dedicatedShapes";
import type { ChartPoint, ScreenPoint } from "./types";
import { pointsAttr, strokeDash, type DrawingRenderBase } from "./drawingLayerShared";

export function CircleNode({ a, b, color, sw, lineStyle, opacity, selected, hit }: DrawingRenderBase) {
  const { cx, cy, r } = circleGeometry(a, b);
  return (
    <g data-drawing-kind="circle" opacity={opacity} {...hit}>
      <circle cx={cx} cy={cy} r={r} fill="transparent" stroke="transparent" strokeWidth={12} />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="rgba(124,77,255,0.1)"
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle)}
        pointerEvents="none"
      />
      <circle cx={cx} cy={cy} r={2.5} fill={color} pointerEvents="none" />
      {selected && (
        <>
          <line
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={color}
            strokeDasharray="3 3"
            pointerEvents="none"
          />
          <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
        </>
      )}
    </g>
  );
}

export function TrianglePatternNode({
  a,
  b,
  vertices,
  color,
  sw,
  lineStyle,
  opacity,
  selected,
  hit,
}: DrawingRenderBase & { vertices?: ScreenPoint[] }) {
  const pts = vertices && vertices.length >= 2 ? vertices : [a, b];
  const geometry = trianglePatternGeometry(pts);
  return (
    <g data-drawing-kind="trianglePattern" opacity={opacity} {...hit}>
      {geometry.polygon.length >= 3 && (
        <polygon
          points={pointsAttr(geometry.polygon)}
          fill="rgba(124,77,255,0.1)"
          stroke="none"
        />
      )}
      <polyline
        points={pointsAttr(pts)}
        fill="none"
        stroke="transparent"
        strokeWidth={12}
      />
      <polyline
        points={pointsAttr(pts)}
        fill="none"
        stroke={color}
        strokeWidth={1}
        strokeDasharray="3 3"
        opacity={0.7}
        pointerEvents="none"
      />
      {geometry.boundaries.map(([p, q], i) => (
        <g key={i}>
          <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="transparent" strokeWidth={12} />
          <line
            x1={p.x}
            y1={p.y}
            x2={q.x}
            y2={q.y}
            stroke={color}
            strokeWidth={sw}
            strokeDasharray={strokeDash(lineStyle)}
          />
        </g>
      ))}
      {pts.map((p, i) => (
        <g key={i} pointerEvents="none">
          {(selected || i < 4) && (
            <circle cx={p.x} cy={p.y} r={selected ? 3.5 : 2.5} fill={selected ? "#fff" : color} stroke={color} />
          )}
          <text x={p.x + 5} y={p.y - 6} fill="#d1d4dc" fontSize={10}>
            {i + 1}
          </text>
        </g>
      ))}
      {pts.length >= 4 && (
        <text
          x={Math.min(...pts.map((p) => p.x))}
          y={Math.min(...pts.map((p) => p.y)) - 12}
          fill={color}
          fontSize={10}
          pointerEvents="none"
        >
          {geometry.classification}
        </text>
      )}
    </g>
  );
}

export function GannSquareFixedNode({
  a,
  b,
  chartA,
  chartB,
  draft,
  color,
  sw,
  lineStyle,
  opacity,
  hit,
}: DrawingRenderBase & {
  chartA?: ChartPoint;
  chartB?: ChartPoint;
  draft?: boolean;
}) {
  const corner = draft ? fixedGannInitialCorner(a, b) : b;
  const g = fixedGannGeometry(a, corner);
  return (
    <g data-drawing-kind="gannSquareFixed" opacity={opacity} {...hit}>
      <rect
        x={g.x0}
        y={g.y0}
        width={Math.max(1, g.x1 - g.x0)}
        height={Math.max(1, g.y1 - g.y0)}
        fill="rgba(124,77,255,0.06)"
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle)}
      />
      {g.grid.map(([p, q], i) => (
        <line
          key={`g-${i}`}
          x1={p.x}
          y1={p.y}
          x2={q.x}
          y2={q.y}
          stroke={color}
          strokeWidth={1}
          strokeOpacity={0.3}
          pointerEvents="none"
        />
      ))}
      {[...g.diagonals, ...g.fans].map(([p, q], i) => (
        <line
          key={`d-${i}`}
          x1={p.x}
          y1={p.y}
          x2={q.x}
          y2={q.y}
          stroke={i === 0 ? "#f0b90b" : color}
          strokeWidth={i === 0 ? sw : 1}
          strokeOpacity={0.8}
          pointerEvents="none"
        />
      ))}
      {g.arcs.map((arc, i) => (
        <polyline
          key={`a-${i}`}
          points={pointsAttr(arc)}
          fill="none"
          stroke={color}
          strokeWidth={1}
          strokeOpacity={0.55}
          strokeDasharray="3 3"
          pointerEvents="none"
        />
      ))}
      {chartA && chartB &&
        FIXED_GANN_LEVELS.filter((_, i) => i % 2 === 0).map((level) => {
          const price = chartA.price + (chartB.price - chartA.price) * level;
          return (
            <text
              key={level}
              x={g.x1 + 4}
              y={a.y + (corner.y - a.y) * level + 3}
              fill={color}
              fontSize={9}
              pointerEvents="none"
            >
              {draft ? `${level}` : Number(price.toPrecision(6))}
            </text>
          );
        })}
      <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
      <text x={g.x0 + 4} y={g.y0 - 5} fill={color} fontSize={10} pointerEvents="none">
        Gann Square Fixed
      </text>
    </g>
  );
}
