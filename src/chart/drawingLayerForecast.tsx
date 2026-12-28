import { useContext } from "react";
import { chartToScreen } from "./coords";
import { DrawingChartContext, GhostCandlesNode } from "./drawingLayerGhost";
import { isFinitePoint, pointsAttr, strokeDash, type DrawingRenderBase } from "./drawingLayerShared";
import type { ChartPoint, ScreenPoint } from "./types";
import {
  forecastCone,
  forecastStats,
  generateGhostFeed,
  projectionChartPoints,
  type ForecastVariant,
} from "../lib/forecastGeometry";
import { projectGhostCandles } from "../lib/ghostCandles";
import { formatMeasurePriceDelta } from "../lib/drawingTools";

function priceText(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return Math.abs(n) >= 1000 ? n.toFixed(2) : String(Number(n.toPrecision(6)));
}

function ArrowHead({ from, to, color }: { from: ScreenPoint; to: ScreenPoint; color: string }) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const size = 10;
  return (
    <polygon
      points={pointsAttr([
        to,
        { x: to.x - size * Math.cos(angle - 0.45), y: to.y - size * Math.sin(angle - 0.45) },
        { x: to.x - size * Math.cos(angle + 0.45), y: to.y - size * Math.sin(angle + 0.45) },
      ])}
      fill={color}
      pointerEvents="none"
    />
  );
}

export function ForecastToolsNode({
  variant,
  a,
  b,
  vertices,
  chartVertices,
  chartA,
  chartB,
  color,
  sw,
  lineStyle,
  opacity,
  selected,
  hit,
  draft,
}: DrawingRenderBase & {
  draft?: boolean;
  variant: ForecastVariant;
  vertices?: ScreenPoint[];
  chartVertices?: ChartPoint[];
  chartA?: ChartPoint;
  chartB?: ChartPoint;
}) {
  const { chart, series, bars } = useContext(DrawingChartContext);

  if (variant === "ghostFeed") {
    if (!chart || !series || !chartA || !chartB) return null;
    const candles = projectGhostCandles(
      chart,
      series,
      generateGhostFeed(chartA, chartB, bars),
      bars,
    );
    return (
      <GhostCandlesNode
        candles={candles}
        color={color}
        sw={sw}
        opacity={opacity}
        selected={selected}
        hit={hit}
        label="Ghost Feed (synthetic)"
        kind="ghostFeed"
      />
    );
  }

  if (variant === "projection") {
    const cp = chartVertices && chartVertices.length >= 2
      ? chartVertices
      : chartA && chartB ? [chartA, chartB] : [];
    const sp = vertices && vertices.length >= 2 ? vertices : [a, b];
    const p0 = sp[0]!;
    const p1 = sp[1]!;
    const complete = cp.length >= 3 && sp.length >= 3;
    const legacy = cp.length === 2 && !draft;
    const origin = complete ? sp[2]! : p1;
    const projected =
      chart && series && (complete || legacy)
        ? projectionChartPoints(cp, bars).map((item) => ({
            ...item,
            screen: chartToScreen(chart, series, item.point, [...bars]),
          }))
        : [];
    const main = projected.find((p) => p.ratio === 1)?.screen;
    return (
      <g data-drawing-kind="projection" opacity={opacity} {...hit}>
        <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="transparent" strokeWidth={12} />
        <line
          x1={p0.x}
          y1={p0.y}
          x2={p1.x}
          y2={p1.y}
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={strokeDash(lineStyle)}
        />
        {complete && (
          <line
            x1={p1.x}
            y1={p1.y}
            x2={origin.x}
            y2={origin.y}
            stroke={color}
            strokeWidth={1}
            strokeDasharray="2 4"
            opacity={0.6}
          />
        )}
        {isFinitePoint(main) && (
          <>
            <line x1={origin.x} y1={origin.y} x2={main.x} y2={main.y} stroke="transparent" strokeWidth={12} />
            <line
              x1={origin.x}
              y1={origin.y}
              x2={main.x}
              y2={main.y}
              stroke={color}
              strokeWidth={sw}
              strokeDasharray="6 4"
            />
            <ArrowHead from={origin} to={main} color={color} />
          </>
        )}
        {projected.map(({ ratio, point, screen }) =>
          isFinitePoint(screen) ? (
            <g key={ratio} pointerEvents="none">
              <line
                x1={screen.x - 12}
                x2={screen.x + 32}
                y1={screen.y}
                y2={screen.y}
                stroke={color}
                strokeWidth={ratio === 1 ? sw : 1}
                strokeDasharray={ratio === 1 ? undefined : "3 3"}
              />
              <text x={screen.x + 36} y={screen.y + 3} fill={color} fontSize={10}>
                {ratio} · {priceText(point.price)}
              </text>
            </g>
          ) : null,
        )}
        <text x={p0.x + 5} y={p0.y - 7} fill={color} fontSize={10} pointerEvents="none">
          Projection
        </text>
        {selected &&
          sp.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={3.5} fill="#fff" stroke={color} />
          ))}
      </g>
    );
  }

  const stats = chartA && chartB ? forecastStats(chartA, chartB, bars) : null;
  const tone = stats?.direction === "down" ? "#f23645" : color;
  const cone = forecastCone(a, b);
  const left = Math.min(a.x, b.x);
  const right = Math.max(a.x, b.x);
  const label = stats
    ? `Forecast ${priceText(chartB!.price)} · ${formatMeasurePriceDelta(stats.delta)}${
        stats.percent == null ? "" : ` (${stats.percent >= 0 ? "+" : ""}${stats.percent.toFixed(2)}%)`
      } · ${stats.bars} bars${
        stats.status === "pending" ? "" : stats.status === "reached" ? " · target reached" : " · target missed"
      }`
    : "Forecast";
  return (
    <g data-drawing-kind="forecast" opacity={opacity} {...hit}>
      <polygon points={pointsAttr(cone)} fill={tone} fillOpacity={0.13} stroke="none" />
      <line x1={left} x2={right} y1={a.y} y2={a.y} stroke={color} strokeDasharray="3 3" opacity={0.65} />
      <line x1={left} x2={right} y1={b.y} y2={b.y} stroke={tone} strokeDasharray="3 3" opacity={0.65} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} />
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke={tone}
        strokeWidth={sw}
        strokeDasharray={strokeDash(lineStyle) ?? "6 4"}
      />
      <ArrowHead from={a} to={b} color={tone} />
      <circle cx={a.x} cy={a.y} r={3.5} fill={color} />
      <text x={b.x + 6} y={b.y - 10} fill={tone} fontSize={10} pointerEvents="none">
        {label}
      </text>
    </g>
  );
}
