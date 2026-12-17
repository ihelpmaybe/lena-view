import { trendAngleDegrees, type MeasureRangeStats } from "../lib/drawings";
import type { ScreenPoint } from "./types";
import type { DrawingHitProps } from "./drawingLayerShared";

export function InfoLineNode({
  a,
  b,
  stats,
  color,
  sw,
  opacity,
  selected,
  hit,
}: {
  a: ScreenPoint;
  b: ScreenPoint;
  stats: MeasureRangeStats | null;
  color: string;
  sw: number;
  opacity: number;
  selected: boolean;
  hit: DrawingHitProps;
}) {
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  const summary = stats
    ? `${stats.priceLine} (${stats.pctLine}) · ${stats.timeLine}`
    : null;
  const chipW = summary ? Math.min(320, Math.max(120, summary.length * 5.8 + 16)) : 0;

  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={sw} />
      {summary && (
        <g pointerEvents="none">
          <rect
            x={midX - chipW / 2}
            y={midY - 24}
            width={chipW}
            height={20}
            rx={4}
            fill="rgba(19,23,34,0.94)"
            stroke="#7c4dff"
            strokeWidth={1}
          />
          <text x={midX} y={midY - 10} textAnchor="middle" fill="#d1d4dc" fontSize={10}>
            {summary}
          </text>
        </g>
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

export function TrendAngleNode({
  a,
  b,
  color,
  sw,
  opacity,
  selected,
  hit,
}: {
  a: ScreenPoint;
  b: ScreenPoint;
  color: string;
  sw: number;
  opacity: number;
  selected: boolean;
  hit: DrawingHitProps;
}) {
  const deg = trendAngleDegrees(a, b);
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  const label = `${Number.isFinite(deg) ? deg : 0}°`;
  const labelW = Math.max(40, label.length * 7 + 14);
  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={sw} />
      <g pointerEvents="none">
        <rect
          x={midX - labelW / 2}
          y={midY - 22}
          width={labelW}
          height={18}
          rx={4}
          fill="rgba(19,23,34,0.94)"
          stroke={color}
          strokeWidth={1}
        />
        <text
          x={midX}
          y={midY - 9}
          textAnchor="middle"
          fill="#f0b90b"
          fontSize={11}
          fontWeight={700}
        >
          {label}
        </text>
      </g>
      {selected && (
        <>
          <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
          <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
        </>
      )}
    </g>
  );
}

export function MeasureRangeNode({
  a,
  b,
  stats,
  opacity,
  selected,
  hit,
}: {
  a: ScreenPoint;
  b: ScreenPoint;
  stats: MeasureRangeStats | null;
  opacity: number;
  selected: boolean;
  hit: DrawingHitProps;
}) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const w = Math.max(2, Math.abs(b.x - a.x));
  const h = Math.max(2, Math.abs(b.y - a.y));
  const stroke = "#f0b90b";
  const midY = y + h / 2;
  const labelPad = 6;
  const priceW = stats ? Math.max(72, stats.priceLine.length * 6.5 + 16) : 0;
  const timeW = stats ? Math.max(96, stats.timeLine.length * 6 + 16) : 0;

  return (
    <g opacity={opacity} {...hit}>
      <rect x={x} y={y} width={w} height={h} fill="transparent" stroke="transparent" strokeWidth={14} />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="rgba(240,185,11,0.14)"
        stroke={stroke}
        strokeWidth={1}
        pointerEvents="none"
      />
      <line x1={x} y1={a.y} x2={x + w} y2={a.y} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      <line x1={x} y1={b.y} x2={x + w} y2={b.y} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      <line x1={a.x} y1={y} x2={a.x} y2={y + h} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      <line x1={b.x} y1={y} x2={b.x} y2={y + h} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {stats && (
        <>
          <g pointerEvents="none">
            <rect
              x={x + w + labelPad}
              y={midY - 22}
              width={priceW}
              height={36}
              rx={4}
              fill="rgba(19,23,34,0.94)"
              stroke={stroke}
              strokeWidth={1}
            />
            <text x={x + w + labelPad + priceW / 2} y={midY - 7} textAnchor="middle" fill="#f0b90b" fontSize={11} fontWeight={700}>
              {stats.priceLine}
            </text>
            <text x={x + w + labelPad + priceW / 2} y={midY + 8} textAnchor="middle" fill="#d1d4dc" fontSize={10}>
              {stats.pctLine}
            </text>
          </g>
          <g pointerEvents="none">
            <rect
              x={x + w / 2 - timeW / 2}
              y={y + h + labelPad}
              width={timeW}
              height={20}
              rx={4}
              fill="rgba(19,23,34,0.94)"
              stroke={stroke}
              strokeWidth={1}
            />
            <text
              x={x + w / 2}
              y={y + h + labelPad + 14}
              textAnchor="middle"
              fill="#d1d4dc"
              fontSize={10}
            >
              {stats.timeLine}
            </text>
          </g>
        </>
      )}
      {selected && (
        <>
          <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={stroke} />
          <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={stroke} />
        </>
      )}
    </g>
  );
}
