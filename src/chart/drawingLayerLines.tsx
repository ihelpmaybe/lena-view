import { useId } from "react";
import { segmentAt } from "../lib/drawings";
import { isGhostFeedDrawing } from "../lib/forecastTools";
import type { ScreenPoint } from "./types";
import {
  isFinitePoint,
  strokeDash,
  type DrawingRenderBase,
} from "./drawingLayerShared";

export function HorzLineNode({ a, color, sw, lineStyle, opacity, hit }: DrawingRenderBase) {
  return (
    <g opacity={opacity} {...hit}>
      <line x1={0} y1={a.y} x2="100%" y2={a.y} stroke="transparent" strokeWidth={12} />
      <line
        x1={0}
        y1={a.y}
        x2="100%"
        y2={a.y}
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle)}
      />
    </g>
  );
}

export function HorzRayNode({ a, color, sw, lineStyle, opacity, hit }: DrawingRenderBase) {
  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={a.y} x2="100%" y2={a.y} stroke="transparent" strokeWidth={12} />
      <line
        x1={a.x}
        y1={a.y}
        x2="100%"
        y2={a.y}
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle)}
      />
      <circle cx={a.x} cy={a.y} r={3} fill={color} />
    </g>
  );
}

export function CrossLineNode({ a, color, sw, lineStyle, opacity, hit }: DrawingRenderBase) {
  return (
    <g opacity={opacity} {...hit}>
      <line x1={0} y1={a.y} x2="100%" y2={a.y} stroke="transparent" strokeWidth={12} />
      <line x1={a.x} y1={0} x2={a.x} y2="100%" stroke="transparent" strokeWidth={12} />
      <line
        x1={0}
        y1={a.y}
        x2="100%"
        y2={a.y}
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle)}
      />
      <line
        x1={a.x}
        y1={0}
        x2={a.x}
        y2="100%"
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle)}
      />
      <circle cx={a.x} cy={a.y} r={3} fill={color} />
    </g>
  );
}

export function VertOrTweetNode({
  kind,
  a,
  b,
  color,
  sw,
  lineStyle,
  opacity,
  text,
  hit,
}: DrawingRenderBase & { kind: "vert" | "tweet"; text?: string }) {
  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={0} x2={a.x} y2="100%" stroke="transparent" strokeWidth={12} />
      <line
        x1={a.x}
        y1={0}
        x2={a.x}
        y2="100%"
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={kind === "tweet" ? "4 3" : strokeDash(lineStyle)}
      />
      {kind === "vert" && <circle cx={a.x} cy={a.y} r={3} fill={color} />}
      {kind === "tweet" && (
        <>
          <circle cx={a.x} cy={Math.min(a.y, b.y) + 14} r={5} fill={color} />
          <text
            x={a.x + 8}
            y={Math.min(a.y, b.y) + 18}
            fill={color}
            fontSize={11}
            fontFamily="inherit"
          >
            {text?.slice(0, 42) || "Tweet"}
          </text>
        </>
      )}
    </g>
  );
}

export function RayLineNode({
  a,
  b,
  lineA,
  lineB,
  color,
  sw,
  lineStyle,
  opacity,
  hit,
}: DrawingRenderBase & { lineA: ScreenPoint; lineB: ScreenPoint }) {
  const [, end] = segmentAt(a, b, false);
  const start = lineA;
  const finish = isFinitePoint(end) ? end : lineB;
  return (
    <g opacity={opacity} {...hit}>
      <line
        x1={start.x}
        y1={start.y}
        x2={finish.x}
        y2={finish.y}
        stroke="transparent"
        strokeWidth={12}
      />
      <line
        x1={start.x}
        y1={start.y}
        x2={finish.x}
        y2={finish.y}
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle)}
      />
      <circle cx={a.x} cy={a.y} r={3} fill={color} />
    </g>
  );
}

export function ExtendedLineNode({
  a,
  b,
  color,
  sw,
  lineStyle,
  opacity,
  selected,
  text,
  hit,
}: DrawingRenderBase & { text?: string }) {
  const [p0, p1] = segmentAt(a, b, true);
  if (!isFinitePoint(p0) || !isFinitePoint(p1)) return null;
  const ghost = isGhostFeedDrawing(text);
  const dash = ghost ? "6 4" : strokeDash(lineStyle);
  const strokeOp = ghost ? 0.45 : 1;
  return (
    <g opacity={opacity} {...hit}>
      <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="transparent" strokeWidth={12} />
      <line
        x1={p0.x}
        y1={p0.y}
        x2={p1.x}
        y2={p1.y}
        stroke={ghost ? "#b2b5be" : color}
        strokeWidth={sw}
        strokeDasharray={dash}
        strokeOpacity={strokeOp}
      />
      {ghost && (
        <>
          {[0.25, 0.5, 0.75].map((t) => (
            <rect
              key={t}
              x={p0.x + (p1.x - p0.x) * t - 3}
              y={p0.y + (p1.y - p0.y) * t - 8}
              width={6}
              height={16}
              fill="rgba(178,181,190,0.2)"
              stroke="rgba(178,181,190,0.35)"
              strokeWidth={1}
              pointerEvents="none"
            />
          ))}
        </>
      )}
      {text === "Projection" && (
        <text
          x={(p0.x + p1.x) / 2}
          y={(p0.y + p1.y) / 2 - 6}
          textAnchor="middle"
          fill="#b2b5be"
          fontSize={10}
          pointerEvents="none"
        >
          Projection
        </text>
      )}
      {selected && (
        <>
          <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
          <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
        </>
      )}
    </g>
  );
}

export function ArrowDrawingNode({
  a,
  b,
  color,
  sw,
  opacity,
  selected,
  text,
  hit,
}: DrawingRenderBase & { text?: string }) {
  const reactId = useId();
  const markerId = `arr-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  if (text === "up" || text === "down" || text === "marker" || text === "flag") {
    const s = 12;
    if (text === "flag") {
      const poleTop = a.y - s * 1.6;
      return (
        <g opacity={opacity} {...hit}>
          <circle cx={a.x} cy={a.y - s * 0.8} r={14} fill="transparent" />
          <line x1={a.x} y1={a.y} x2={a.x} y2={poleTop} stroke={color} strokeWidth={sw} />
          <path
            d={`M ${a.x} ${poleTop} L ${a.x + s * 1.2} ${poleTop + s * 0.55} L ${a.x} ${poleTop + s * 0.95} Z`}
            fill={color}
          />
        </g>
      );
    }
    if (text === "up") {
      return (
        <g opacity={opacity} {...hit}>
          <circle cx={a.x} cy={a.y} r={12} fill="transparent" />
          <path
            d={`M ${a.x} ${a.y - s} L ${a.x - s * 0.55} ${a.y + s * 0.35} L ${a.x + s * 0.55} ${a.y + s * 0.35} Z`}
            fill={color}
          />
        </g>
      );
    }
    if (text === "down") {
      return (
        <g opacity={opacity} {...hit}>
          <circle cx={a.x} cy={a.y} r={12} fill="transparent" />
          <path
            d={`M ${a.x} ${a.y + s} L ${a.x - s * 0.55} ${a.y - s * 0.35} L ${a.x + s * 0.55} ${a.y - s * 0.35} Z`}
            fill={color}
          />
        </g>
      );
    }
    return (
      <g opacity={opacity} {...hit}>
        <circle cx={a.x} cy={a.y} r={14} fill="transparent" />
        <line
          x1={a.x - s}
          y1={a.y}
          x2={a.x + s * 0.35}
          y2={a.y}
          stroke={color}
          strokeWidth={sw}
        />
        <path
          d={`M ${a.x + s} ${a.y} L ${a.x + s * 0.25} ${a.y - s * 0.42} L ${a.x + s * 0.25} ${a.y + s * 0.42} Z`}
          fill={color}
        />
      </g>
    );
  }
  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} />
      <defs>
        <marker id={markerId} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill={color} />
        </marker>
      </defs>
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke={color}
        strokeWidth={sw}
        markerEnd={`url(#${markerId})`}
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

export function TrendLineNode({
  a,
  b,
  lineA,
  lineB,
  color,
  sw,
  lineStyle,
  opacity,
  selected,
  hit,
}: DrawingRenderBase & { lineA: ScreenPoint; lineB: ScreenPoint }) {
  return (
    <g opacity={opacity} {...hit}>
      <line
        x1={lineA.x}
        y1={lineA.y}
        x2={lineB.x}
        y2={lineB.y}
        stroke="transparent"
        strokeWidth={12}
      />
      <line
        x1={lineA.x}
        y1={lineA.y}
        x2={lineB.x}
        y2={lineB.y}
        stroke={color}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle)}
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
