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
    return v.filter(
      (row): row is SavedIndicatorPack =>
        !!row &&
        typeof row === "object" &&
        typeof (row as SavedIndicatorPack).id === "string" &&
        typeof (row as SavedIndicatorPack).label === "string" &&
        Array.isArray((row as SavedIndicatorPack).names),
    );
  } catch {
    return [];
  }
}

function writeAll(rows: SavedIndicatorPack[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX)));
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
  const id = `pack_${Date.now().toString(36)}`;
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
