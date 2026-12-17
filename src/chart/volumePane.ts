import type { IChartApi } from "lightweight-charts";

const STORAGE_KEY = "lena-view.volPaneStretch.v1";
export const VOL_PANE_INDEX = 1;

/** Default share of chart height for the volume pane (0–1). */
export const DEFAULT_VOL_HEIGHT_RATIO = 0.22;

const MIN_VOL_RATIO = 0.1;
const MAX_VOL_RATIO = 0.55;

function clampRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return DEFAULT_VOL_HEIGHT_RATIO;
  return Math.min(MAX_VOL_RATIO, Math.max(MIN_VOL_RATIO, ratio));
}

function readAll(): Record<string, number> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === "object" && !Array.isArray(v)
      ? (v as Record<string, number>)
      : {};
  } catch {
    return {};
  }
}

export function loadVolPaneHeightRatio(symbol: string): number | null {
  const n = readAll()[symbol];
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return clampRatio(n);
}

export function saveVolPaneHeightRatio(symbol: string, ratio: number): void {
  if (typeof localStorage === "undefined" || !Number.isFinite(ratio)) return;
  try {
    const all = readAll();
    all[symbol] = clampRatio(ratio);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    /* ignore storage quota / private-mode write failures */
  }
}

/** Apply relative pane stretch factors from a volume height ratio. */
export function applyVolPaneStretch(chart: IChartApi, volRatio: number): void {
  try {
    const panes = chart.panes();
    if (panes.length < 2) return;
    const v = clampRatio(volRatio);
    panes[0].setStretchFactor(1 - v);
    panes[VOL_PANE_INDEX].setStretchFactor(v);
  } catch {
    /* chart disposed or pane unavailable */
  }
}

/** Ratio of volume pane stretch to total (main + volume). */
export function readVolHeightRatio(chart: IChartApi): number | null {
  try {
    const panes = chart.panes();
    if (panes.length < 2) return null;
    const v = panes[VOL_PANE_INDEX].getStretchFactor();
    const m = panes[0].getStretchFactor();
    const sum = v + m;
    if (!Number.isFinite(sum) || !(sum > 0)) return null;
    return clampRatio(v / sum);
  } catch {
    return null;
  }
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
  let panes;
  try {
    panes = chart.panes();
  } catch {
    return null;
  }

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
    try {
      chart.addPane();
    } catch {
      return null;
    }
    const saved = loadVolPaneHeightRatio(symbol);
    applyVolPaneStretch(chart, saved ?? DEFAULT_VOL_HEIGHT_RATIO);
  }

  return VOL_PANE_INDEX;
}
