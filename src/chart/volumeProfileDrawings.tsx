import type { IChartApi, ISeriesApi } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import {
  anchoredVolumeProfileBins,
  fixedRangeVolumeProfileBins,
  computeProfileValueArea,
  type ProfileBin,
} from "../lib/volumeProfile";
import type { Drawing } from "./types";
import { VolumeProfileHistogramOverlay } from "./VolumeProfileHistogramOverlay";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;

export function profileBinsForDrawing(drawing: Drawing, bars: Bar[]): ProfileBin[] {
  if (drawing.kind === "vpFixed") {
    const t0 = drawing.a.time as number;
    const t1 = drawing.b.time as number;
    return fixedRangeVolumeProfileBins(bars, t0, t1);
  }
  if (drawing.kind === "vpAnchored") {
    return anchoredVolumeProfileBins(bars, drawing.a.time as number);
  }
  return [];
}

export function histogramRightXForDrawing(
  chart: IChartApi,
  drawing: Drawing,
): number | null {
  const plotW = chart.timeScale().width();
  if (!(plotW > 0)) return null;
  if (drawing.kind === "vpFixed") {
    const xA = chart.timeScale().timeToCoordinate(drawing.a.time);
    const xB = chart.timeScale().timeToCoordinate(drawing.b.time);
    if (xA == null && xB == null) return plotW;
    if (xA == null) return xB;
    if (xB == null) return xA;
    return Math.min(plotW, Math.max(xA, xB));
  }
  return plotW;
}

type OverlayProps = {
  chart: IChartApi | null;
  series: AnySeries | null;
  drawings: Drawing[];
  bars: Bar[];
  version: number;
};

export function VolumeProfileDrawingOverlays({
  chart,
  series,
  drawings,
  bars,
  version,
}: OverlayProps) {
  if (!chart || !series) return null;
  const vpDrawings = drawings.filter((d) => d.kind === "vpFixed" || d.kind === "vpAnchored");
  if (!vpDrawings.length) return null;

  return (
    <>
      {vpDrawings.map((d) => {
        const bins = profileBinsForDrawing(d, bars);
        const anchorRightX = histogramRightXForDrawing(chart, d);
        const valueArea = computeProfileValueArea(bins);
        return (
          <VolumeProfileHistogramOverlay
            key={d.id}
            chart={chart}
            series={series}
            bins={bins}
            valueArea={valueArea}
            enabled
            version={version}
            anchorRightX={anchorRightX}
            className="drawing-vp"
          />
        );
      })}
    </>
  );
}