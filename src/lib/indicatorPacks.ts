import type { ActiveIndicator } from "../chart/types";
import { INDICATOR_PRESETS, type IndicatorPreset } from "./indicatorPresets";

const STORAGE_KEY = "lena-view.indicator-packs.v1";
const MAX = 12;

export type SavedIndicatorPack = {
  id: string;
  label: string;
  blurb: string;
  names: string[];
  savedAt: string;
};

function readAll(): SavedIndicatorPack[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    const out: SavedIndicatorPack[] = [];
    for (const item of v) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const row = item as Record<string, unknown>;
      if (
        typeof row.id === "string" &&
        row.id &&
        typeof row.label === "string" &&
        Array.isArray(row.names)
      ) {
        const names = row.names.filter((n): n is string => typeof n === "string" && n.length > 0);
        if (!names.length) continue;
        out.push({
          id: row.id,
          label: row.label,
          blurb: typeof row.blurb === "string" ? row.blurb : names.join(", ").slice(0, 120),
          names,
          savedAt: typeof row.savedAt === "string" ? row.savedAt : "",
        });
      }
      if (out.length >= MAX) break;
    }
    return out;
  } catch {
    return [];
  }
}

function writeAll(rows: SavedIndicatorPack[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX)));
  } catch {
    /* quota / private mode */
  }
}

export function listSavedIndicatorPacks(): SavedIndicatorPack[] {
  return readAll();
}

export function saveIndicatorPackFromActive(
  indicators: ActiveIndicator[],
  label?: string,
): SavedIndicatorPack | null {
  const names = indicators.filter((i) => i.visible !== false).map((i) => i.name);
  if (!names.length) return null;
  const id = `pack_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const row: SavedIndicatorPack = {
    id,
    label: (label?.trim() || `Custom pack (${names.length})`).slice(0, 48),
    blurb: names.join(", ").slice(0, 120),
    names,
    savedAt: new Date().toISOString(),
  };
  writeAll([row, ...readAll().filter((p) => p.id !== id)]);
  return row;
}

export function removeSavedIndicatorPack(id: string): void {
  writeAll(readAll().filter((p) => p.id !== id));
}

/** Builtin presets + local saved packs for the indicator modal. */
export function allIndicatorPackPresets(): IndicatorPreset[] {
  const saved = readAll().map(
    (p): IndicatorPreset => ({
      id: p.id,
      label: p.label,
      blurb: p.blurb,
      names: p.names,
    }),
  );
  return [...INDICATOR_PRESETS, ...saved];
}
