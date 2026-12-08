import { useEffect, useState } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import { barsForInterval } from "../data/ohlc";
import type { IntervalId } from "../data/markets";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;

type Props = {
  chart: IChartApi | null;
  series: AnySeries | null;
  sourceBars: Bar[];
  displayBars: Bar[];
  interval: string;
  enabled: boolean;
  version: number;
};

type Band = { x0: number; x1: number };

/** Subtle overnight / feed-gap shading when session breaks are on. */
export function SessionGapBands({
  chart,
  series,
  sourceBars,
  displayBars,
  interval,
  enabled,
  version,
}: Props) {
  const [bands, setBands] = useState<Band[]>([]);

  useEffect(() => {
    if (!chart || !series || !enabled || sourceBars.length < 2 || displayBars.length < 2) {
      setBands([]);
      return;
    }
    const { stepSec } = barsForInterval(interval as IntervalId);
    const threshold = Math.max(stepSec * 1.75, 3600);
    const next: Band[] = [];
    const ts = chart.timeScale();

    for (let i = 1; i < sourceBars.length; i++) {
      const srcGap = (sourceBars[i]!.time as number) - (sourceBars[i - 1]!.time as number);
      if (srcGap <= threshold) continue;
      const t0 = displayBars[i - 1]!.time as UTCTimestamp;
      const t1 = displayBars[i]!.time as UTCTimestamp;
      const x0 = ts.timeToCoordinate(t0);
      const x1 = ts.timeToCoordinate(t1);
      if (x0 == null || x1 == null) continue;
      const left = Math.min(x0, x1);
      const right = Math.max(x0, x1);
      if (right - left < 3) continue;
      next.push({ x0: left, x1: right });
    }
    setBands(next);
  }, [chart, series, sourceBars, displayBars, interval, enabled, version]);

  if (!enabled || !bands.length) return null;

  return (
    <svg className="chart-overlay session-gap-bands" aria-hidden>
      {bands.map((b, i) => (
        <rect
          key={`${b.x0}-${b.x1}-${i}`}
          x={b.x0}
          y={0}
          width={Math.max(1, b.x1 - b.x0)}
          height="100%"
          className="session-gap-band"
        />
      ))}
    </svg>
  );
}