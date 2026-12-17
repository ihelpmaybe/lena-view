/** Per-symbol price-scale + crosshair prefs in localStorage. */

import type { VolumeProfileMode } from "../lib/volumeProfile";

const STORAGE_KEY = "lena-view.scale.v1";

export type ScalePrefs = {
  autoScale: boolean;
  logScale: boolean;
  pctScale: boolean;
  invertScale: boolean;
  crosshair: boolean;
  lastPriceLine: boolean;
  /** When true, time scale shows session/overnight gaps; when false, bars are evenly spaced. */
  sessionBreaks: boolean;
  /** @deprecated use volumeProfileMode === "session" */
  sessionVolumeProfile: boolean;
  volumeProfileMode: VolumeProfileMode;
  vpFromTime?: number;
  vpToTime?: number;
  vpAnchorTime?: number;
};

export const DEFAULT_SCALE_PREFS: ScalePrefs = {
  autoScale: true,
  logScale: false,
  pctScale: false,
  invertScale: false,
  crosshair: true,
  lastPriceLine: true,
  sessionBreaks: false,
  sessionVolumeProfile: false,
  volumeProfileMode: "off",
};

function readAll(): Record<string, Partial<ScalePrefs>> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === "object" && !Array.isArray(v)
      ? (v as Record<string, Partial<ScalePrefs>>)
      : {};
  } catch {
    return {};
  }
}

function finiteOrUndefined(n: unknown): number | undefined {
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
}

export function loadScalePrefs(symbol: string): ScalePrefs {
  const row = readAll()[symbol] ?? {};
  const merged: ScalePrefs = { ...DEFAULT_SCALE_PREFS, ...row };
  if (merged.pctScale && merged.logScale) {
    merged.logScale = false;
  }
  if (!row.volumeProfileMode && row.sessionVolumeProfile === true) {
    merged.volumeProfileMode = "session";
  }
  merged.sessionVolumeProfile = merged.volumeProfileMode === "session";
  merged.vpFromTime = finiteOrUndefined(merged.vpFromTime);
  merged.vpToTime = finiteOrUndefined(merged.vpToTime);
  merged.vpAnchorTime = finiteOrUndefined(merged.vpAnchorTime);
  return merged;
}

export function saveScalePrefs(symbol: string, prefs: ScalePrefs): void {
  if (typeof localStorage === "undefined") return;
  try {
    const all = readAll();
    all[symbol] = prefs;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    /* ignore storage quota / private-mode write failures */
  }
}

/** Merge current toggles into storage for `symbol`. */
export function persistScalePrefs(symbol: string, prefs: ScalePrefs): void {
  saveScalePrefs(symbol, prefs);
}
