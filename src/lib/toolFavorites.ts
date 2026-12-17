import type { DrawToolId } from "../data/tools";

const STORAGE_KEY = "lena-view.tool-favorites.v1";
const MAX = 8;

const DEFAULT: DrawToolId[] = ["trend", "horz", "fibRetrace", "rect", "text", "measure"];

function readAll(): DrawToolId[] {
  if (typeof localStorage === "undefined") return [...DEFAULT];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT];
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v) || !v.length) return [...DEFAULT];
    const clean = v.filter((id): id is DrawToolId => typeof id === "string" && id.length > 0).slice(0, MAX);
    return clean.length ? clean : [...DEFAULT];
  } catch {
    return [...DEFAULT];
  }
}

function writeAll(ids: DrawToolId[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(0, MAX)));
  } catch {
    /* quota / private mode */
  }
}

export function loadToolFavorites(): DrawToolId[] {
  return readAll();
}

export function saveToolFavorites(ids: DrawToolId[]): DrawToolId[] {
  const next = ids.slice(0, MAX);
  writeAll(next);
  return next;
}

export function toggleToolFavorite(id: DrawToolId, current: DrawToolId[]): DrawToolId[] {
  const on = current.includes(id);
  const next = on ? current.filter((x) => x !== id) : [...current, id].slice(0, MAX);
  return saveToolFavorites(next);
}