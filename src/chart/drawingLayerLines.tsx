import { createContext, useContext, useId } from "react";
import { segmentAt } from "../lib/drawings";
import { isGhostFeedDrawing } from "../lib/forecastTools";
import { horizontalArrowPoints } from "../lib/dedicatedShapes";
import type { ChartPoint, ScreenPoint } from "./types";
import { chartToScreen } from "./coords";
import { formatTweetTimeUTC, tweetBarIndex } from "../lib/tweetTimeline";
import { DrawingChartContext } from "./drawingLayerGhost";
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

export const MainPaneHeightContext = createContext<number | null>(null);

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
  independentTweet,
  tweetTimestamp,
  chartA,
}: DrawingRenderBase & { kind: "vert" | "tweet"; text?: string; independentTweet?: boolean; tweetTimestamp?: number; chartA?: ChartPoint }) {
  const mainHeight = useContext(MainPaneHeightContext);
  const { chart, series, bars } = useContext(DrawingChartContext);
  let tweetY = independentTweet ? Math.min(160, (mainHeight ?? 400) * 0.3) : Math.min(a.y, b.y) + 14;
  const clipId = useId();
  const clipped = kind === "tweet" && mainHeight !== null;
  const end = clipped ? mainHeight : "100%";
  const axisY = chart
    ? chart.panes().reduce((sum, pane) => sum + pane.getHeight(), 0)
    : mainHeight ?? 400;

  let candle: ScreenPoint | null = null;
  if (kind === "tweet" && chart && series && chartA && bars.length) {
    const time = chartA.time as number;
    const index = tweetBarIndex(bars, time);
    const bar = index >= 0 ? bars[index] : undefined;
    if (bar) {
      const high = typeof bar.high === "number" ? bar.high : NaN;
      const low = typeof bar.low === "number" ? bar.low : NaN;
      const close = typeof bar.close === "number" ? bar.close : NaN;
      const price = Number.isFinite(high) && Number.isFinite(low) ? (high + low) / 2 : close;
      if (Number.isFinite(price)) {
        const point = chartToScreen(
          chart,
          series,
          { time: bar.time as ChartPoint["time"], price },
          bars as { time: ChartPoint["time"] }[],
        );
        if (point && isFinitePoint(point)) candle = point;
      }
    }
  }

  if (kind === "tweet") {
    const height = mainHeight ?? 400;
    tweetY = Math.max(8, Math.min(tweetY, Math.max(8, height - 12)));
    // Keep the pin above its candle so the connector only travels downward.
    if (candle && candle.y <= tweetY) {
      tweetY = Math.max(8, candle.y - Math.min(28, Math.max(12, candle.y - 8)));
    }
  }
  const target = candle ?? { x: a.x, y: tweetY };
  const connectorPoints = target.y >= tweetY
    ? `${a.x},${tweetY} ${target.x},${target.y} ${target.x},${axisY}`
    : `${a.x},${tweetY} ${target.x},${axisY}`;
  const plotWidth = chart ? chart.timeScale().width() : Infinity;
  const label = text?.slice(0, 42) || "Tweet";
  const timestampLabel = kind === "tweet" && tweetTimestamp != null ? formatTweetTimeUTC(tweetTimestamp) : null;
  const labelLength = Math.max(label.length, timestampLabel?.length ?? 0);
  const labelLeft = kind === "tweet" && a.x + 8 + labelLength * 6 > plotWidth;
  const clipLeft = Math.min(a.x, target.x) - (labelLeft ? 12 + labelLength * 7 : 12);

  return (
    <g opacity={opacity} {...hit}>
      {clipped && (
        <defs>
          <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
            <rect x={clipLeft} y={0} width={1000 + Math.abs(a.x - clipLeft)} height={mainHeight} />
          </clipPath>
          <clipPath id={`${clipId}-connector`} clipPathUnits="userSpaceOnUse">
            <rect x={clipLeft} y={0} width={1000 + Math.abs(target.x - a.x)} height={axisY} />
          </clipPath>
        </defs>
      )}
      <line
        x1={a.x} y1={0} x2={a.x} y2={end}
        stroke="transparent" strokeWidth={12}
        clipPath={clipped ? `url(#${clipId})` : undefined}
      />
      {kind === "tweet" ? (
        <polyline
          className="tweet-connector"
          points={connectorPoints}
          fill="none"
          stroke={color}
          strokeWidth={1}
          strokeDasharray="none"
          clipPath={clipped ? `url(#${clipId}-connector)` : undefined}
        />
      ) : (
        <line
          x1={a.x}
          y1={0}
          x2={a.x}
          y2={end}
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={strokeDash(lineStyle)}
        />
      )}
      {kind === "vert" && <circle cx={a.x} cy={a.y} r={3} fill={color} />}
      {kind === "tweet" && (
        <g clipPath={clipped ? `url(#${clipId})` : undefined}>
          <circle cx={a.x} cy={tweetY} r={5} fill={color} />
          <text
            x={labelLeft ? a.x - 8 : a.x + 8}
            textAnchor={labelLeft ? "end" : "start"}
            y={tweetY + 4}
            fill={color}
            fontSize={11}
            fontFamily="inherit"
          >
            {text?.slice(0, 42) || "Tweet"}
          </text>
          {timestampLabel && (
            <text
              className="tweet-timestamp"
              x={labelLeft ? a.x - 8 : a.x + 8}
              textAnchor={labelLeft ? "end" : "start"}
              y={tweetY + 18 <= (mainHeight ?? 400) - 2 ? tweetY + 18 : tweetY - 10}
              fill={color}
              fontSize={10}
              fontFamily="inherit"
            >
              {timestampLabel}
            </text>
          )}
        </g>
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

  if (text === "left" || text === "right") {
    const points = horizontalArrowPoints(a, text);
    return (
      <g data-drawing-kind={`arrow-${text}`} opacity={opacity} {...hit}>
        <polygon
          points={points.map((p) => `${p.x},${p.y}`).join(" ")}
          fill={color}
          stroke={selected ? "#fff" : color}
          strokeWidth={selected ? 1.5 : 1}
          strokeLinejoin="round"
        />
      </g>
    );
  }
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
