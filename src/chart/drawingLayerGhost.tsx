import { createContext, useContext } from "react";
import type { IChartApi, ISeriesApi } from "./canvasChart";
import type { BarsPatternSnapshot, ChartPoint } from "./types";
import {
  captureBarsPattern,
  nearestBarIndex,
  positionBarsPattern,
  projectGhostCandles,
  type CandleBar,
} from "../lib/ghostCandles";
import type { DrawingRenderBase } from "./drawingLayerShared";

type GhostContextValue = {
  chart: IChartApi | null;
  series: ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline"> | null;
  bars: readonly CandleBar[];
};

export const DrawingChartContext = createContext<GhostContextValue>({
  chart: null,
  series: null,
  bars: [],
});

export function GhostCandlesNode({
  candles,
  color,
  sw,
  opacity,
  selected,
  hit,
  label,
  kind,
}: {
  candles: ReturnType<typeof projectGhostCandles>;
  color: string;
  sw: number;
  opacity: number;
  selected: boolean;
  hit: DrawingRenderBase["hit"];
  label: string;
  kind: string;
}) {
  if (!candles.length) return null;
  const left = Math.min(...candles.map((c) => c.x - c.width / 2));
  const right = Math.max(...candles.map((c) => c.x + c.width / 2));
  const top = Math.min(...candles.map((c) => Math.min(c.high, c.low)));
  const bottom = Math.max(...candles.map((c) => Math.max(c.high, c.low)));
  return (
    <g data-drawing-kind={kind} opacity={opacity} {...hit}>
      {candles.map((c, i) => {
        const fill = c.bullish ? "#26a69a" : "#ef5350";
        return (
          <g key={i} data-ghost-candle={c.bullish ? "up" : "down"}>
            <line
              x1={c.x}
              x2={c.x}
              y1={c.high}
              y2={c.low}
              stroke="transparent"
              strokeWidth={Math.max(8, c.width)}
            />
            <line
              x1={c.x}
              x2={c.x}
              y1={c.high}
              y2={c.low}
              stroke={fill}
              strokeWidth={Math.max(1, sw * 0.8)}
              opacity={0.55}
              pointerEvents="none"
            />
            <rect
              x={c.x - c.width / 2}
              y={Math.min(c.open, c.close)}
              width={c.width}
              height={Math.max(1, Math.abs(c.close - c.open))}
              fill={fill}
              fillOpacity={0.28}
              stroke={fill}
              strokeOpacity={0.75}
              strokeWidth={Math.max(0.75, sw * 0.8)}
            />
          </g>
        );
      })}
      {selected && (
        <rect
          x={left - 3}
          y={top - 3}
          width={right - left + 6}
          height={bottom - top + 6}
          fill="none"
          stroke={color}
          strokeDasharray="4 3"
          pointerEvents="none"
        />
      )}
      <text x={left} y={top - 7} fill={color} fontSize={10} pointerEvents="none">
        {label}
      </text>
    </g>
  );
}

export function BarsPatternNode({
  snapshot,
  chartA,
  chartB,
  draft,
  ...base
}: DrawingRenderBase & {
  snapshot?: BarsPatternSnapshot;
  chartA?: ChartPoint;
  chartB?: ChartPoint;
  draft?: boolean;
}) {
  const { chart, series, bars } = useContext(DrawingChartContext);
  if (!chart || !series || !chartA) return null;

  if (!snapshot) {
    if (!draft || !chartB) return null;
    const captured = captureBarsPattern(bars, chartA, chartB);
    if (!captured) return null;
    const firstTime = Math.min(chartA.time, chartB.time);
    const startIndex = nearestBarIndex(bars, firstTime);
    if (startIndex < 0) return null;
    const original = captured.candles.map((c, i) => ({
      ...c,
      time: bars[startIndex + i]!.time,
    }));
    return (
      <GhostCandlesNode
        {...base}
        candles={projectGhostCandles(chart, series, original, bars)}
        label={`Bars Pattern · ${captured.candles.length} bars`}
        kind="barsPattern"
        selected
      />
    );
  }

  const candles = projectGhostCandles(
    chart,
    series,
    positionBarsPattern(snapshot, chartA, bars),
    bars,
  );
  return (
    <GhostCandlesNode
      {...base}
      candles={candles}
      label={`Bars Pattern · ${snapshot.candles.length} bars`}
      kind="barsPattern"
    />
  );
}
