import { parseFibTimeVariant } from "../lib/channelTools";
import {
  fibChannelRailPoint,
  fibCirclesMaxRadius,
  fibSpeedArcsSvgPaths,
  fibSpeedFanSegments,
  fibSpiralScreenPoints,
  fibTimeScreenLineXs,
  fibWedgeSegments,
  parallelChannelOffset,
  segmentAt,
} from "../lib/drawings";
import { FIB_EXTENSION_LEVELS, FIB_LEVELS, type ScreenPoint } from "./types";
import {
  finitePoints,
  isFinitePoint,
  isFiniteSegment,
  pointsAttr,
  type DrawingRenderBase,
} from "./drawingLayerShared";

const POSITIVE_FIB_LEVELS = FIB_LEVELS.filter((lv) => lv > 1e-6);

export function FibWedgeNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const wedges = fibWedgeSegments(a, b).filter(isFiniteSegment);
  return (
    <g opacity={opacity} {...hit}>
      {wedges.map(([f0, f1], i) => (
        <line
          key={i}
          x1={f0.x}
          y1={f0.y}
          x2={f1.x}
          y2={f1.y}
          stroke={i === wedges.length - 1 ? "rgba(240,185,11,0.85)" : color}
          strokeWidth={sw}
          strokeOpacity={0.78}
        />
      ))}
      <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
    </g>
  );
}

export function FibSpiralNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const spiral = finitePoints(fibSpiralScreenPoints(a, b));
  if (spiral.length < 2) return null;
  const flat = pointsAttr(spiral);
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
      <circle cx={a.x} cy={a.y} r={3} fill="#7c4dff" pointerEvents="none" />
    </g>
  );
}

export function FibSpeedArcsNode({ a, b, opacity, hit }: DrawingRenderBase) {
  const arcs = fibSpeedArcsSvgPaths(a, b);
  const rMax = Math.max(0, fibCirclesMaxRadius(a, b));
  const ang0 = Math.atan2(b.y - a.y, b.x - a.x);
  return (
    <g opacity={opacity} {...hit}>
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke="rgba(124,77,255,0.45)"
        strokeWidth={1}
        strokeDasharray="3 2"
      />
      <circle cx={a.x} cy={a.y} r={3} fill="#7c4dff" pointerEvents="none" />
      <circle cx={b.x} cy={b.y} r={3} fill="rgba(124,77,255,0.75)" pointerEvents="none" />
      {arcs.map((d, i) => {
        const lv = POSITIVE_FIB_LEVELS[i] ?? i;
        return (
          <g key={lv}>
            <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
            <path
              d={d}
              fill="none"
              stroke={lv === 1 ? "rgba(240,185,11,0.9)" : "rgba(120,123,134,0.85)"}
              strokeWidth={lv === 0.618 ? 1.25 : 1}
              pointerEvents="none"
            />
          </g>
        );
      })}
      {Number.isFinite(rMax) &&
        POSITIVE_FIB_LEVELS.map((lv) => {
          const r = lv * rMax;
          const labelX = a.x + r * Math.cos(ang0 + Math.PI / 4) + 4;
          const labelY = a.y + r * Math.sin(ang0 + Math.PI / 4) - 2;
          if (!Number.isFinite(labelX) || !Number.isFinite(labelY)) return null;
          return (
            <text key={`lbl-${lv}`} x={labelX} y={labelY} fill="#b2b5be" fontSize="10" pointerEvents="none">
              {lv.toFixed(3)}
            </text>
          );
        })}
    </g>
  );
}

export function FibSpeedFanNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const fans = fibSpeedFanSegments(a, b).filter(isFiniteSegment);
  return (
    <g opacity={opacity} {...hit}>
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke="rgba(124,77,255,0.35)"
        strokeWidth={1}
        strokeDasharray="4 3"
      />
      {fans.map(([f0, f1], i) => {
        const lv = FIB_LEVELS[i] ?? i;
        const fanStroke = lv === 0.5 || lv === 0.618 ? "rgba(240,185,11,0.8)" : color;
        return (
          <line
            key={lv}
            x1={f0.x}
            y1={f0.y}
            x2={f1.x}
            y2={f1.y}
            stroke={fanStroke}
            strokeWidth={sw}
            strokeOpacity={lv === 0 || lv === 1 ? 0.95 : 0.75}
          />
        );
      })}
      <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
      <circle cx={b.x} cy={b.y} r={3} fill="rgba(124,77,255,0.75)" pointerEvents="none" />
    </g>
  );
}

export function FibTimezoneNode({
  a,
  b,
  color,
  sw,
  opacity,
  selected,
  text,
  hit,
}: DrawingRenderBase & { text?: string }) {
  const ftVar = parseFibTimeVariant(text);
  const xs = fibTimeScreenLineXs(a, b, ftVar).filter(Number.isFinite);
  return (
    <g opacity={opacity} {...hit}>
      {xs.map((lx, i) => (
        <line
          key={`ftz-hit-${i}`}
          x1={lx}
          y1={0}
          x2={lx}
          y2="100%"
          stroke="transparent"
          strokeWidth={12}
        />
      ))}
      {xs.map((lx, i) => (
        <line
          key={`ftz-v-${i}`}
          x1={lx}
          y1={0}
          x2={lx}
          y2="100%"
          stroke={color}
          strokeWidth={1}
          strokeDasharray="4 4"
          opacity={0.85}
          pointerEvents="none"
        />
      ))}
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke={color}
        strokeWidth={sw}
        strokeDasharray="6 4"
        opacity={0.75}
        pointerEvents="none"
      />
      {selected && (
        <>
          <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
          <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
        </>
      )}
    </g>
  );
}

export function FibCirclesNode({ a, b, opacity, hit }: DrawingRenderBase) {
  const rMax = Math.max(0, fibCirclesMaxRadius(a, b));
  return (
    <g opacity={opacity} {...hit}>
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke="rgba(124,77,255,0.45)"
        strokeWidth={1}
        strokeDasharray="3 2"
      />
      <circle cx={a.x} cy={a.y} r={3} fill="#7c4dff" pointerEvents="none" />
      <circle cx={b.x} cy={b.y} r={3} fill="rgba(124,77,255,0.75)" pointerEvents="none" />
      {Number.isFinite(rMax) &&
        POSITIVE_FIB_LEVELS.map((lv) => {
          const r = lv * rMax;
          if (!Number.isFinite(r) || r < 0) return null;
          const ringStroke =
            lv === 1 ? "rgba(124,77,255,0.9)" : "rgba(120,123,134,0.85)";
          const labelX = a.x + r + 4;
          const labelY = a.y - 2;
          return (
            <g key={lv}>
              <circle
                cx={a.x}
                cy={a.y}
                r={r}
                fill="none"
                stroke={ringStroke}
                strokeWidth={lv === 0.5 ? 1.25 : 1}
              />
              <circle
                cx={a.x}
                cy={a.y}
                r={r}
                fill="none"
                stroke="transparent"
                strokeWidth={10}
              />
              <text x={labelX} y={labelY} fill="#b2b5be" fontSize="10">
                {lv.toFixed(3)}
              </text>
            </g>
          );
        })}
    </g>
  );
}

export function FibRetracementNode({ a, b, opacity, hit }: DrawingRenderBase) {
  const x0 = Math.min(a.x, b.x) - 20;
  const x1 = Math.max(a.x, b.x) + 70;
  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#7c4dff" strokeWidth={1} />
      {FIB_LEVELS.map((lv) => {
        const y = a.y + (b.y - a.y) * lv;
        return (
          <g key={lv}>
            <line x1={x0} y1={y} x2={x1} y2={y} stroke="rgba(120,123,134,0.85)" strokeWidth={1} />
            <text x={x1 + 4} y={y - 2} fill="#b2b5be" fontSize="10">
              {lv.toFixed(3)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function FibExtensionNode({
  a,
  b,
  vertices,
  opacity,
  hit,
}: DrawingRenderBase & { vertices?: ScreenPoint[] }) {
  const pts = vertices && vertices.length >= 3 ? vertices : [a, b, b];
  const [ta, tb, tc] = pts;
  const legY = tb.y - ta.y;
  const x0 = Math.min(ta.x, tb.x, tc.x) - 20;
  const x1 = Math.max(ta.x, tb.x, tc.x) + 70;
  return (
    <g opacity={opacity} {...hit}>
      <line x1={ta.x} y1={ta.y} x2={tb.x} y2={tb.y} stroke="#7c4dff" strokeWidth={1} />
      <line x1={tb.x} y1={tb.y} x2={tc.x} y2={tc.y} stroke="rgba(124,77,255,0.55)" strokeWidth={1} strokeDasharray="3 2" />
      <circle cx={tc.x} cy={tc.y} r={3} fill="#7c4dff" />
      {FIB_EXTENSION_LEVELS.map((lv) => {
        const y = tc.y + legY * lv;
        return (
          <g key={lv}>
            <line x1={x0} y1={y} x2={x1} y2={y} stroke="rgba(120,123,134,0.85)" strokeWidth={1} />
            <text x={x1 + 4} y={y - 2} fill="#b2b5be" fontSize="10">
              {lv.toFixed(3)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function FibChannelNode({
  a,
  b,
  vertices,
  opacity,
  hit,
}: DrawingRenderBase & { vertices?: ScreenPoint[] }) {
  const pts = vertices && vertices.length >= 3 ? vertices : [a, b, b];
  const [sa, sb, sc] = pts;
  const off = parallelChannelOffset(sa, sb, sc);
  return (
    <g opacity={opacity} {...hit}>
      <line x1={sa.x} y1={sa.y} x2={sb.x} y2={sb.y} stroke="rgba(124,77,255,0.45)" strokeWidth={1} />
      {vertices && vertices.length >= 3 && (
        <circle cx={sc.x} cy={sc.y} r={3} fill="#7c4dff" pointerEvents="none" />
      )}
      {FIB_LEVELS.map((lv) => {
        const la = fibChannelRailPoint(sa, sb, off, lv, "a");
        const lb = fibChannelRailPoint(sa, sb, off, lv, "b");
        const [r0, r1] = segmentAt(la, lb, true);
        if (!isFinitePoint(r0) || !isFinitePoint(r1)) return null;
        const railStroke = lv === 0 || lv === 1 ? "rgba(124,77,255,0.85)" : "rgba(120,123,134,0.85)";
        const labelX = Math.max(la.x, lb.x) + 8;
        const labelY = (la.y + lb.y) / 2 - 2;
        return (
          <g key={lv}>
            <line x1={r0.x} y1={r0.y} x2={r1.x} y2={r1.y} stroke={railStroke} strokeWidth={lv === 0.5 ? 1.25 : 1} />
            <line x1={la.x} y1={la.y} x2={lb.x} y2={lb.y} stroke="transparent" strokeWidth={10} />
            <text x={labelX} y={labelY} fill="#b2b5be" fontSize="10">
              {lv.toFixed(3)}
            </text>
          </g>
        );
      })}
    </g>
  );
}
