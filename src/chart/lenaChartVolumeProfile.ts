import type { IChartApi, Time } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import {
  anchoredVolumeProfileBins,
  downloadProfileBinsJson,
  fixedRangeVolumeProfileBins,
  menuVolumeProfileBins,
  utcDayKey,
  visibleRangeVolumeProfileBins,
  type ProfileBin,
  type VolumeProfileMode,
} from "../lib/volumeProfile";
import type { Drawing } from "./types";

export function captureVisibleVpRange(
  chart: IChartApi | null,
  bars: readonly Bar[],
): { from: number; to: number } | null {
  if (!chart || !bars.length) return null;
  let vr;
  try {
    vr = chart.timeScale().getVisibleLogicalRange();
  } catch {
    return null;
  }
  if (!vr) return null;
  const i0 = Math.max(0, Math.min(bars.length - 1, Math.floor(vr.from)));
  const i1 = Math.max(0, Math.min(bars.length - 1, Math.ceil(vr.to)));
  const from = bars[i0]?.time as number | undefined;
  const to = bars[i1]?.time as number | undefined;
  if (from == null || to == null) return null;
  return { from, to };
}

export function resolveMenuVolumeProfileRightX(
  chart: IChartApi | null,
  mode: VolumeProfileMode,
  vpFromTime: number | undefined,
  vpToTime: number | undefined,
): number | null {
  if (!chart || mode !== "fixed" || vpFromTime == null || vpToTime == null) {
    return null;
  }
  try {
    const xA = chart.timeScale().timeToCoordinate(vpFromTime as Time);
    const xB = chart.timeScale().timeToCoordinate(vpToTime as Time);
    const plotW = chart.timeScale().width();
    if (xA == null && xB == null) return plotW;
    if (xA == null) return xB;
    if (xB == null) return xA;
    return Math.min(plotW, Math.max(xA, xB));
  } catch {
    return null;
  }
}

export function computeMenuVolumeProfileBins(
  mode: VolumeProfileMode,
  bars: Bar[],
  vpFromTime: number | undefined,
  vpToTime: number | undefined,
  vpAnchorTime: number | undefined,
  symbol?: string,
): ProfileBin[] {
  return menuVolumeProfileBins(mode, bars, vpFromTime, vpToTime, vpAnchorTime, 24, symbol);
}

export function computeVisibleVolumeProfileBins(chart: IChartApi | null, bars: Bar[]): ProfileBin[] {
  if (!chart || !bars.length) return [];
  try {
    return visibleRangeVolumeProfileBins(bars, chart.timeScale().getVisibleLogicalRange(), 24);
  } catch {
    return [];
  }
}

export function exportVisibleVolumeProfileBins(
  symbol: string,
  chart: IChartApi | null,
  bars: Bar[],
): void {
  const bins = computeVisibleVolumeProfileBins(chart, bars);
  const last = bars[bars.length - 1];
  downloadProfileBinsJson(bins, {
    symbol,
    sessionUtcDay: utcDayKey(last ? (last.time as number) : Math.floor(Date.now() / 1000)),
  });
}

export function computeDrawingProfileBins(drawing: Drawing, bars: Bar[]): ProfileBin[] {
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

export function exportMenuVolumeProfileBins(
  symbol: string,
  mode: VolumeProfileMode,
  bars: Bar[],
  vpFromTime: number | undefined,
  vpToTime: number | undefined,
  vpAnchorTime: number | undefined,
): void {
  const bins = menuVolumeProfileBins(mode, bars, vpFromTime, vpToTime, vpAnchorTime, 24, symbol);
  const last = bars[bars.length - 1];
  const sessionUtcDay = last
    ? utcDayKey(last.time as number)
    : utcDayKey(Math.floor(Date.now() / 1000));
  downloadProfileBinsJson(bins, { symbol, sessionUtcDay });
}
