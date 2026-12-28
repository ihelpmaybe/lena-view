import { useContext, useId } from "react";
import type { IChartApi, ISeriesApi, Logical } from "./canvasChart";
import type { ChartPoint, ScreenPoint } from "./types";
import { chartToScreen } from "./coords";
import { DrawingChartContext } from "./drawingLayerGhost";
import { isFinitePoint, pointsAttr, strokeDash, type DrawingRenderBase } from "./drawingLayerShared";
import { anchoredVwapDrawingPoints, type VwapDrawingBar } from "../lib/anchoredVwapDrawing";
import { fmtPrice } from "../lib/format";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;

export function projectAnchoredVwap(
  chart: IChartApi,
  series: AnySeries,
  bars: readonly VwapDrawingBar[],
  anchor: ChartPoint,
) {
  const values = anchoredVwapDrawingPoints(bars, anchor);
  const points: ScreenPoint[] = [];
  let lastValue: number | null = null;
  const indexByTime = new Map<number, number>();
  bars.forEach((b, i) => indexByTime.set(Number(b.time), i));
  const ts = chart.timeScale();
  for (const v of values) {
    const i = indexByTime.get(Number(v.time));
    const x = i == null ? null : ts.logicalToCoordinate(i as Logical);
    const y = series.priceToCoordinate(v.value);
    const p =
      x != null && y != null && Number.isFinite(x) && Number.isFinite(y)
        ? { x: Number(x), y: Number(y) }
        : chartToScreen(
            chart,
            series,
            { time: v.time, price: v.value },
            bars as { time: ChartPoint["time"] }[],
          );
    if (isFinitePoint(p)) {
      points.push(p);
      lastValue = v.value;
    }
  }
  return { points, lastValue };
}

export function AnchoredVwapNode({
  a,
  chartA,
  color,
  sw,
  lineStyle,
  opacity,
  selected,
  hit,
}: DrawingRenderBase & { chartA?: ChartPoint }) {
  const { chart, series, bars } = useContext(DrawingChartContext);
  const clipId = useId();
  if (!chart || !series || !chartA) return null;
  const { points, lastValue } = projectAnchoredVwap(chart, series, bars, chartA);
  const start = points[0] ?? a;
  const end = points[points.length - 1] ?? start;
  const width = chart.timeScale().width();
  const height = chart.panes()[0]?.getHeight();
  const clipped = width > 0 && height != null && height > 0;
  const attr = pointsAttr(points);
  const label = lastValue == null ? "Anchored VWAP" : `Anchored VWAP ${fmtPrice(lastValue)}`;
  const labelX = Math.max(4, Math.min(end.x + 6, (width > 0 ? width : end.x) - 150));

  return (
    <g
      data-drawing-kind="anchoredVwap"
      opacity={opacity}
      clipPath={clipped ? `url(#${clipId})` : undefined}
      {...hit}
    >
      {clipped && (
        <defs>
          <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
            <rect x={0} y={0} width={width} height={height} />
          </clipPath>
        </defs>
      )}
      {points.length > 1 && (
        <>
          <polyline points={attr} fill="none" stroke="transparent" strokeWidth={Math.max(12, sw + 6)} />
          <polyline
            points={attr}
            fill="none"
            stroke={color}
            strokeWidth={sw}
            strokeDasharray={strokeDash(lineStyle)}
            strokeLinejoin="round"
            pointerEvents="none"
          />
        </>
      )}
      {selected && (
        <line
          x1={start.x}
          y1={0}
          x2={start.x}
          y2={clipped ? height : "100%"}
          stroke={color}
          strokeDasharray="3 3"
          opacity={0.6}
          pointerEvents="none"
        />
      )}
      <circle cx={start.x} cy={start.y} r={8} fill="transparent" />
      <circle
        cx={start.x}
        cy={start.y}
        r={selected ? 4 : 3}
        fill={selected ? "#fff" : color}
        stroke={color}
        pointerEvents="none"
      />
      <text
        x={labelX}
        y={Math.max(12, end.y - 8)}
        fill={color}
        fontSize={10}
        pointerEvents="none"
      >
        {label}
      </text>
    </g>
  );
}
