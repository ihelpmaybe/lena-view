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
    const t0 = Number(drawing.a.time);
    const t1 = Number(drawing.b.time);
    if (!Number.isFinite(t0) || !Number.isFinite(t1)) return [];
    return fixedRangeVolumeProfileBins(bars, t0, t1);
  }
  if (drawing.kind === "vpAnchored") {
    const t0 = Number(drawing.a.time);
    if (!Number.isFinite(t0)) return [];
    return anchoredVolumeProfileBins(bars, t0);
  }
  return [];
}

export function histogramRightXForDrawing(
  chart: IChartApi,
  drawing: Drawing,
): number | null {
  const plotW = chart.timeScale().width();
  if (!Number.isFinite(plotW) || !(plotW > 0)) return null;
  if (drawing.kind === "vpFixed") {
    const rawA = chart.timeScale().timeToCoordinate(drawing.a.time);
    const rawB = chart.timeScale().timeToCoordinate(drawing.b.time);
    const xA = rawA != null && Number.isFinite(rawA) ? rawA : null;
    const xB = rawB != null && Number.isFinite(rawB) ? rawB : null;
    if (xA == null && xB == null) return plotW;
    if (xA == null) return Math.min(plotW, xB!);
    if (xB == null) return Math.min(plotW, xA);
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
  const vpDrawings = drawings.filter(
    (d) => !d.hidden && (d.kind === "vpFixed" || d.kind === "vpAnchored"),
  );
  if (!vpDrawings.length) return null;

  return (
    <>
      {vpDrawings.map((d) => {
        const bins = profileBinsForDrawing(d, bars);
        if (!bins.length) return null;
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
