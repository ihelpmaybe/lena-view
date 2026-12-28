import type { ActiveIndicator } from "../chart/types";
import { INDICATOR_PRESETS, activeIndicatorFromName, type IndicatorPreset } from "./indicatorPresets";

const STORAGE_KEY = "lena-view.indicator-packs.v1";
export const MAX_INDICATOR_PACKS = 12;
const MAX = MAX_INDICATOR_PACKS;

export type SavedPackIndicator = Omit<ActiveIndicator, "id" | "visible">;

export type SavedIndicatorPack = {
  id: string;
  label: string;
  blurb: string;
  names: string[];
  savedAt: string;
  indicators?: SavedPackIndicator[];
};

function cleanIndicator(raw: unknown): SavedPackIndicator | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.name !== "string" || !row.name.trim()) return null;
  if (row.pane !== "overlay" && row.pane !== "separate") return null;
  const out: SavedPackIndicator = { name: row.name, pane: row.pane };
  for (const key of ["period", "period2", "signalPeriod", "stdDev"] as const) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) out[key] = value;
  }
  if (
    typeof row.source === "string" &&
    ["close", "open", "high", "low", "hl2", "hlc3"].includes(row.source)
  ) {
    out.source = row.source as ActiveIndicator["source"];
  }
  return out;
}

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
        const pack: SavedIndicatorPack = {
          id: row.id,
          label: row.label,
          blurb: typeof row.blurb === "string" ? row.blurb : names.join(", ").slice(0, 120),
          names,
          savedAt: typeof row.savedAt === "string" ? row.savedAt : "",
        };
        if (Array.isArray(row.indicators)) {
          pack.indicators = row.indicators
            .map(cleanIndicator)
            .filter((i): i is SavedPackIndicator => i !== null);
        }
        out.push(pack);
      }
      if (out.length >= MAX) break;
    }
    return out;
  } catch {
    return [];
  }
}

function writeAll(rows: SavedIndicatorPack[]): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX)));
    return true;
  } catch {
    /* quota / private mode */
    return false;
  }
}

export function listSavedIndicatorPacks(): SavedIndicatorPack[] {
  return readAll();
}

export function saveIndicatorPackFromActive(
  indicators: ActiveIndicator[],
  label?: string,
): SavedIndicatorPack | null {
  const visible = indicators.filter((i) => i.visible !== false);
  const names = visible.map((i) => i.name);
  if (!names.length) return null;
  const packLabel = (label?.trim() || `Custom pack (${names.length})`).slice(0, 48);
  const existing = readAll();
  const previous = existing.find((p) => p.label.toLowerCase() === packLabel.toLowerCase());
  const id =
    previous?.id ?? `pack_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const row: SavedIndicatorPack = {
    id,
    label: packLabel,
    blurb: names.join(", ").slice(0, 120),
    names,
    savedAt: new Date().toISOString(),
    indicators: visible
      .map(cleanIndicator)
      .filter((i): i is SavedPackIndicator => i !== null),
  };
  return writeAll([row, ...existing.filter((p) => p.id !== id)]) ? row : null;
}

export function removeSavedIndicatorPack(id: string): boolean {
  return writeAll(readAll().filter((p) => p.id !== id));
}

/** Restore a saved pack as the chart's indicator set, including saved parameters. */
export function restoreIndicatorPack(pack: SavedIndicatorPack): ActiveIndicator[] {
  return pack.names.map((name) => {
    const base = activeIndicatorFromName(name);
    const saved = pack.indicators?.find((i) => i.name === name);
    if (!saved) return base;
    return { ...saved, id: base.id, visible: true };
  });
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
