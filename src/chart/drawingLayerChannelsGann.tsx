import {
  disjointChannelRails,
  flatTopChannelRails,
  parseChannelVariant,
  parsePitchforkVariant,
} from "../lib/channelTools";
import {
  gannBoxGridLines,
  gannFanSegments,
  parallelChannelOffset,
  pitchfanFanSegments,
  pitchforkTineSegments,
  segmentAt,
} from "../lib/drawings";
import { FIB_LEVELS, type ScreenPoint } from "./types";
import {
  isFinitePoint,
  isFiniteSegment,
  type DrawingRenderBase,
} from "./drawingLayerShared";

export function ParallelChannelNode({
  a,
  b,
  vertices,
  color,
  sw,
  opacity,
  text,
  hit,
}: DrawingRenderBase & { vertices?: ScreenPoint[]; text?: string }) {
  const chVar = parseChannelVariant(text);
  const pts = vertices && vertices.length >= 2 ? vertices : [a, b, b];
  if (chVar === "regres") {
    const [r0, r1] = segmentAt(a, b, true);
    if (!isFinitePoint(r0) || !isFinitePoint(r1)) return null;
    return (
      <g opacity={opacity} {...hit}>
        <line x1={r0.x} y1={r0.y} x2={r1.x} y2={r1.y} stroke="transparent" strokeWidth={14} />
        <line x1={r0.x} y1={r0.y} x2={r1.x} y2={r1.y} stroke={color} strokeWidth={sw} />
        <text x={r1.x + 6} y={r1.y - 4} fill="#b2b5be" fontSize="10">
          Reg
        </text>
      </g>
    );
  }
  if (chVar === "disjoint" && pts.length >= 4) {
    const rails = disjointChannelRails(pts);
    if (rails && isFiniteSegment(rails[0]) && isFiniteSegment(rails[1])) {
      const [r0, r1] = rails;
      return (
        <g opacity={opacity} {...hit}>
          <line x1={r0[0].x} y1={r0[0].y} x2={r0[1].x} y2={r0[1].y} stroke="transparent" strokeWidth={12} />
          <line x1={r1[0].x} y1={r1[0].y} x2={r1[1].x} y2={r1[1].y} stroke="transparent" strokeWidth={12} />
          <line x1={r0[0].x} y1={r0[0].y} x2={r0[1].x} y2={r0[1].y} stroke={color} strokeWidth={sw} />
          <line x1={r1[0].x} y1={r1[0].y} x2={r1[1].x} y2={r1[1].y} stroke={color} strokeWidth={sw} />
        </g>
      );
    }
  }
  const [sa, sb, sc] = pts.length >= 3 ? pts : [pts[0], pts[1], pts[1]];
  const flatRails = chVar === "flatTop" ? flatTopChannelRails(sa, sb, sc) : null;
  const off = parallelChannelOffset(sa, sb, sc);
  const railA: [ScreenPoint, ScreenPoint] = flatRails ? flatRails[0] : [sa, sb];
  const railB: [ScreenPoint, ScreenPoint] = flatRails
    ? flatRails[1]
    : [
        { x: sa.x + off.x, y: sa.y + off.y },
        { x: sb.x + off.x, y: sb.y + off.y },
      ];
  if (!isFiniteSegment(railA) || !isFiniteSegment(railB)) return null;
  const channelPoly = `${railA[0].x},${railA[0].y} ${railA[1].x},${railA[1].y} ${railB[1].x},${railB[1].y} ${railB[0].x},${railB[0].y}`;
  return (
    <g opacity={opacity} {...hit}>
      <polygon points={channelPoly} fill="rgba(124,77,255,0.08)" stroke="none" />
      <line x1={railA[0].x} y1={railA[0].y} x2={railA[1].x} y2={railA[1].y} stroke="transparent" strokeWidth={12} />
      <line x1={railB[0].x} y1={railB[0].y} x2={railB[1].x} y2={railB[1].y} stroke="transparent" strokeWidth={12} />
      <line x1={railA[0].x} y1={railA[0].y} x2={railA[1].x} y2={railA[1].y} stroke={color} strokeWidth={sw} />
      <line x1={railB[0].x} y1={railB[0].y} x2={railB[1].x} y2={railB[1].y} stroke={color} strokeWidth={sw} />
      {vertices && vertices.length >= 3 && chVar !== "disjoint" && (
        <circle cx={sc.x} cy={sc.y} r={3} fill={color} pointerEvents="none" />
      )}
    </g>
  );
}

export function PitchforkNode({
  a,
  b,
  vertices,
  color,
  sw,
  opacity,
  text,
  hit,
}: DrawingRenderBase & { vertices?: ScreenPoint[]; text?: string }) {
  const pts = vertices && vertices.length >= 3 ? vertices : [a, b, b];
  const [p0, p1, p2] = pts;
  const pfVar = parsePitchforkVariant(text);
  const tines = pitchforkTineSegments(p0, p1, p2, pfVar);
  if (
    !isFiniteSegment(tines.median) ||
    !isFiniteSegment(tines.upper) ||
    !isFiniteSegment(tines.lower)
  ) {
    return null;
  }
  return (
    <g opacity={opacity} {...hit}>
      <line
        x1={tines.median[0].x}
        y1={tines.median[0].y}
        x2={tines.median[1].x}
        y2={tines.median[1].y}
        stroke="rgba(240,185,11,0.75)"
        strokeWidth={sw}
      />
      <line
        x1={tines.upper[0].x}
        y1={tines.upper[0].y}
        x2={tines.upper[1].x}
        y2={tines.upper[1].y}
        stroke={color}
        strokeWidth={sw}
      />
      <line
        x1={tines.lower[0].x}
        y1={tines.lower[0].y}
        x2={tines.lower[1].x}
        y2={tines.lower[1].y}
        stroke={color}
        strokeWidth={sw}
      />
      <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="rgba(124,77,255,0.35)" strokeWidth={1} strokeDasharray="4 3" />
      {vertices && vertices.length >= 3 && (
        <>
          <circle cx={p0.x} cy={p0.y} r={3} fill={color} pointerEvents="none" />
          <circle cx={p1.x} cy={p1.y} r={3} fill={color} pointerEvents="none" />
          <circle cx={p2.x} cy={p2.y} r={3} fill="#f0b90b" pointerEvents="none" />
        </>
      )}
    </g>
  );
}

export function PitchfanNode({
  a,
  b,
  vertices,
  color,
  sw,
  opacity,
  hit,
}: DrawingRenderBase & { vertices?: ScreenPoint[] }) {
  const pts = vertices && vertices.length >= 3 ? vertices : [a, b, b];
  const [p0, p1, p2] = pts;
  const fans = pitchfanFanSegments(p0, p1, p2).filter(isFiniteSegment);
  return (
    <g opacity={opacity} {...hit}>
      <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="rgba(124,77,255,0.35)" strokeWidth={1} strokeDasharray="4 3" />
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
      {vertices && vertices.length >= 3 && (
        <>
          <circle cx={p0.x} cy={p0.y} r={3} fill={color} pointerEvents="none" />
          <circle cx={p1.x} cy={p1.y} r={3} fill={color} pointerEvents="none" />
          <circle cx={p2.x} cy={p2.y} r={3} fill="#f0b90b" pointerEvents="none" />
        </>
      )}
    </g>
  );
}

export function GannFanNode({ a, b, color, sw, opacity, hit }: DrawingRenderBase) {
  const fans = gannFanSegments(a, b).filter(isFiniteSegment);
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
      {fans.map(([f0, f1], i) => (
        <line
          key={i}
          x1={f0.x}
          y1={f0.y}
          x2={f1.x}
          y2={f1.y}
          stroke={i === 4 ? "rgba(240,185,11,0.9)" : color}
          strokeWidth={sw}
          strokeOpacity={i === 4 ? 0.95 : 0.7}
        />
      ))}
      <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
    </g>
  );
}

export function GannBoxNode({
  kind,
  a,
  b,
  color,
  sw,
  opacity,
  hit,
}: DrawingRenderBase & { kind: "gannBox" | "gannSquare" }) {
  const lines = gannBoxGridLines(a, b, 4, kind === "gannSquare").filter(isFiniteSegment);
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const side =
    kind === "gannSquare" ? Math.max(x1 - x0, Math.abs(b.y - a.y)) : Math.abs(b.y - a.y);
  const y1 = kind === "gannSquare" ? y0 + side : Math.max(a.y, b.y);
  return (
    <g opacity={opacity} {...hit}>
      <rect
        x={x0}
        y={y0}
        width={Math.max(1, kind === "gannSquare" ? side : x1 - x0)}
        height={Math.max(1, y1 - y0)}
        fill="rgba(124,77,255,0.06)"
        stroke={color}
        strokeWidth={sw}
      />
      {lines.map(([p0, p1], i) => (
        <line
          key={i}
          x1={p0.x}
          y1={p0.y}
          x2={p1.x}
          y2={p1.y}
          stroke={color}
          strokeWidth={1}
          strokeOpacity={0.35}
        />
      ))}
    </g>
  );
}
