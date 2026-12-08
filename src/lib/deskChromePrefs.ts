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
    return v && typeof v === "object" ? (v as DeskChromePrefs) : {};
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
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}