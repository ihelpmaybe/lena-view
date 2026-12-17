/** Persisted desk chrome toggles (localStorage). */

const STORAGE_KEY = "lena-view.chrome-prefs.v1";

export type DeskChromePrefs = {
  stayInDrawing?: boolean;
  compareDualAxis?: boolean;
  chartTimeZone?: string;
};

function readAll(): DeskChromePrefs {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const obj = v as Record<string, unknown>;
    const clean: DeskChromePrefs = {};
    if (typeof obj.stayInDrawing === "boolean") clean.stayInDrawing = obj.stayInDrawing;
    if (typeof obj.compareDualAxis === "boolean") clean.compareDualAxis = obj.compareDualAxis;
    if (typeof obj.chartTimeZone === "string") clean.chartTimeZone = obj.chartTimeZone;
    return clean;
  } catch {
    return {};
  }
}

export function loadDeskChromePrefs(): DeskChromePrefs {
  return readAll();
}

export function saveDeskChromePrefs(patch: Partial<DeskChromePrefs>): void {
  if (typeof localStorage === "undefined") return;
  const next = { ...readAll(), ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* quota / private mode */
  }
}