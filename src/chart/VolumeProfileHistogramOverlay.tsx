import type { IChartApi, ISeriesApi } from "lightweight-charts";
import { computeProfileValueArea, type ProfileBin, type ProfileValueArea } from "../lib/volumeProfile";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;

type Props = {
  chart: IChartApi | null;
  series: AnySeries | null;
  bins: ProfileBin[];
  enabled: boolean;
  version: number;
  /** Histogram grows left from this x; defaults to plot right edge. */
  anchorRightX?: number | null;
  /** Precomputed POC/VAH/VAL; defaults to compute from bins. */
  valueArea?: ProfileValueArea | null;
  className?: string;
};

const MAX_WIDTH_PX = 64;

/** Price-pane VP histogram (session, fixed range, anchored). */
export function VolumeProfileHistogramOverlay({
  chart,
  series,
  bins,
  enabled,
  version,
  anchorRightX,
  valueArea,
  className = "session-vp",
}: Props) {
  void version;
  if (!enabled || !chart || !series || !bins.length) return null;

  const maxVol = Math.max(...bins.map((b) => b.volume), 1);
  const plotW = chart.timeScale().width();
  if (!(plotW > 0)) return null;
  const rightX = anchorRightX != null && Number.isFinite(anchorRightX) ? anchorRightX : plotW;

  const rects: { x: number; y0: number; y1: number; w: number }[] = [];
  for (const bin of bins) {
    if (!(bin.volume > 0)) continue;
    const yTop = series.priceToCoordinate(bin.priceHigh);
    const yBot = series.priceToCoordinate(bin.priceLow);
    if (yTop == null || yBot == null) continue;
    const y0 = Math.min(yTop, yBot);
    const y1 = Math.max(yTop, yBot);
    if (y1 - y0 < 0.5) continue;
    const w = (bin.volume / maxVol) * MAX_WIDTH_PX;
    rects.push({ x: rightX - w, y0, y1, w });
  }

  const computedLevels = valueArea ?? computeProfileValueArea(bins);
  const markerLines: { y: number; label: string; stroke: string }[] = [];
  if (computedLevels) {
    for (const [price, label, stroke] of [
      [computedLevels.poc, "POC", "rgba(255,193,7,0.95)"],
      [computedLevels.vah, "VAH", "rgba(120,200,255,0.85)"],
      [computedLevels.val, "VAL", "rgba(120,200,255,0.85)"],
    ] as const) {
      const y = series.priceToCoordinate(price);
      if (y != null) markerLines.push({ y, label, stroke });
    }
  }

  const labelX = Math.max(4, rightX - MAX_WIDTH_PX - 28);

  return (
    <svg className={`chart-overlay ${className}`} aria-hidden>
      {rects.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={r.y0}
          width={r.w}
          height={Math.max(1, r.y1 - r.y0)}
          fill="rgba(124,77,255,0.38)"
          stroke="rgba(124,77,255,0.55)"
          strokeWidth={0.5}
        />
      ))}
      {markerLines.map((m) => (
        <g key={m.label}>
          <line
            x1={labelX}
            x2={rightX}
            y1={m.y}
            y2={m.y}
            stroke={m.stroke}
            strokeWidth={1}
            strokeDasharray={m.label === "POC" ? undefined : "4 3"}
          />
          <text
            x={labelX}
            y={m.y - 3}
            fill={m.stroke}
            fontSize={9}
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            {m.label}
          </text>
        </g>
      ))}
    </svg>
  );
}