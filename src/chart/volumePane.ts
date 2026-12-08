import type { IChartApi } from "lightweight-charts";

const STORAGE_KEY = "lena-view.volPaneStretch.v1";
export const VOL_PANE_INDEX = 1;

/** Default share of chart height for the volume pane (0–1). */
export const DEFAULT_VOL_HEIGHT_RATIO = 0.22;

const MIN_VOL_RATIO = 0.1;
const MAX_VOL_RATIO = 0.55;

function readAll(): Record<string, number> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === "object" ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function loadVolPaneHeightRatio(symbol: string): number | null {
  const n = readAll()[symbol];
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return Math.min(MAX_VOL_RATIO, Math.max(MIN_VOL_RATIO, n));
}

export function saveVolPaneHeightRatio(symbol: string, ratio: number): void {
  if (typeof localStorage === "undefined") return;
  const all = readAll();
  all[symbol] = Math.min(MAX_VOL_RATIO, Math.max(MIN_VOL_RATIO, ratio));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

function clampRatio(ratio: number): number {
  return Math.min(MAX_VOL_RATIO, Math.max(MIN_VOL_RATIO, ratio));
}

/** Apply relative pane stretch factors from a volume height ratio. */
export function applyVolPaneStretch(chart: IChartApi, volRatio: number): void {
  const panes = chart.panes();
  if (panes.length < 2) return;
  const v = clampRatio(volRatio);
  panes[0].setStretchFactor(1 - v);
  panes[VOL_PANE_INDEX].setStretchFactor(v);
}

/** Ratio of volume pane stretch to total (main + volume). */
export function readVolHeightRatio(chart: IChartApi): number | null {
  const panes = chart.panes();
  if (panes.length < 2) return null;
  const v = panes[VOL_PANE_INDEX].getStretchFactor();
  const m = panes[0].getStretchFactor();
  const sum = v + m;
  if (!(sum > 0)) return null;
  return clampRatio(v / sum);
}

/**
 * Ensure a dedicated volume pane exists when volume is shown.
 * Returns pane index for the volume histogram, or null when hidden.
 */
export function syncVolumePane(
  chart: IChartApi,
  visible: boolean,
  symbol: string,
): number | null {
  const panes = chart.panes();

  if (!visible) {
    if (panes.length > 1) {
      try {
        chart.removePane(VOL_PANE_INDEX);
      } catch {
        /* pane already removed */
      }
    }
    return null;
  }

  const hadVolPane = panes.length > 1;
  if (!hadVolPane) {
    chart.addPane();
  }

  if (!hadVolPane) {
    const saved = loadVolPaneHeightRatio(symbol);
    applyVolPaneStretch(chart, saved ?? DEFAULT_VOL_HEIGHT_RATIO);
  }

  return VOL_PANE_INDEX;
}