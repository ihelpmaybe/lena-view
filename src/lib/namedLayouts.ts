import type { ChartLayout } from "../hooks/useDeskState";
import type { ActiveIndicator } from "../chart/types";

const STORAGE_KEY = "lena-view.named-layouts.v1";
export const MAX_NAMED_LAYOUTS = 16;
const MAX = MAX_NAMED_LAYOUTS;

type ScaleKey = "logScale" | "autoScale" | "pctScale" | "invertScale";
const SCALE_KEYS: ScaleKey[] = ["logScale", "autoScale", "pctScale", "invertScale"];

export type NamedLayoutSnapshot = {
  id: string;
  name: string;
  savedAt: string;
  chartLayout: ChartLayout;
  layoutName: string;
  symbol: string;
  interval: string;
  chartStyle: string;
  compare: string[];
  indicators: Array<
    Pick<ActiveIndicator, "name" | "pane" | "period" | "period2" | "signalPeriod" | "stdDev" | "visible" | "source">
  >;
  panes?: string[];
  scales?: Partial<Record<ScaleKey, boolean>>;
  mtfOverlay?: boolean;
};

const VALID_CHART_LAYOUTS = new Set<ChartLayout>(["single", "dual", "quad"]);

function sanitizeLayoutIndicator(
  raw: unknown,
): NamedLayoutSnapshot["indicators"][number] | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const ind = raw as Record<string, unknown>;
  if (typeof ind.name !== "string" || !ind.name.trim()) return null;
  if (ind.pane !== "overlay" && ind.pane !== "separate") return null;
  const clean: NamedLayoutSnapshot["indicators"][number] = {
    name: ind.name,
    pane: ind.pane,
  };
  if (typeof ind.period === "number" && Number.isFinite(ind.period) && ind.period > 0) {
    clean.period = ind.period;
  }
  if (typeof ind.period2 === "number" && Number.isFinite(ind.period2) && ind.period2 > 0) {
    clean.period2 = ind.period2;
  }
  if (
    typeof ind.signalPeriod === "number" &&
    Number.isFinite(ind.signalPeriod) &&
    ind.signalPeriod > 0
  ) {
    clean.signalPeriod = ind.signalPeriod;
  }
  if (typeof ind.stdDev === "number" && Number.isFinite(ind.stdDev) && ind.stdDev > 0) {
    clean.stdDev = ind.stdDev;
  }
  if (typeof ind.visible === "boolean") clean.visible = ind.visible;
  if (
    typeof ind.source === "string" &&
    ["close", "open", "high", "low", "hl2", "hlc3"].includes(ind.source)
  ) {
    clean.source = ind.source as ActiveIndicator["source"];
  }
  return clean;
}

function readAll(): NamedLayoutSnapshot[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    const out: NamedLayoutSnapshot[] = [];
    for (const item of v) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const row = item as Record<string, unknown>;
      if (
        typeof row.id !== "string" ||
        !row.id.trim() ||
        typeof row.name !== "string" ||
        !row.name.trim() ||
        typeof row.symbol !== "string" ||
        !row.symbol.trim() ||
        typeof row.interval !== "string" ||
        !row.interval.trim() ||
        typeof row.chartStyle !== "string" ||
        !row.chartStyle.trim() ||
        typeof row.chartLayout !== "string" ||
        !VALID_CHART_LAYOUTS.has(row.chartLayout as ChartLayout)
      ) {
        continue;
      }
      const compare = Array.isArray(row.compare)
        ? row.compare.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        : [];
      const indicators = Array.isArray(row.indicators)
        ? row.indicators
            .map(sanitizeLayoutIndicator)
            .filter((x): x is NonNullable<typeof x> => x !== null)
        : [];
      const snapshot: NamedLayoutSnapshot = {
        id: row.id,
        name: row.name,
        savedAt: typeof row.savedAt === "string" ? row.savedAt : "",
        chartLayout: row.chartLayout as ChartLayout,
        layoutName: typeof row.layoutName === "string" && row.layoutName.trim() ? row.layoutName : row.name,
        symbol: row.symbol,
        interval: row.interval,
        chartStyle: row.chartStyle,
        compare,
        indicators,
      };
      if (
        Array.isArray(row.panes) &&
        row.panes.length === 3 &&
        row.panes.every((p) => typeof p === "string" && p.trim().length > 0)
      ) {
        snapshot.panes = [...row.panes] as string[];
      }
      if (row.scales && typeof row.scales === "object" && !Array.isArray(row.scales)) {
        const scales = row.scales as Record<string, unknown>;
        snapshot.scales = {};
        for (const key of SCALE_KEYS) {
          if (typeof scales[key] === "boolean") snapshot.scales[key] = scales[key] as boolean;
        }
      }
      if (typeof row.mtfOverlay === "boolean") snapshot.mtfOverlay = row.mtfOverlay;
      out.push(snapshot);
      if (out.length >= MAX) break;
    }
    return out;
  } catch {
    return [];
  }
}

function writeAll(rows: NamedLayoutSnapshot[]): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX)));
    return true;
  } catch {
    /* quota / private mode */
    return false;
  }
}

export function listNamedLayouts(): NamedLayoutSnapshot[] {
  return readAll();
}

export function saveNamedLayout(
  input: Omit<NamedLayoutSnapshot, "id" | "savedAt"> & { id?: string },
): NamedLayoutSnapshot {
  const id =
    input.id?.trim() || `lay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const row: NamedLayoutSnapshot = {
    ...input,
    id,
    name: input.name.trim() || "Untitled",
    compare: Array.isArray(input.compare) ? [...input.compare] : [],
    indicators: Array.isArray(input.indicators)
      ? input.indicators.map((i) => ({ ...i }))
      : [],
    savedAt: new Date().toISOString(),
  };
  const rest = readAll().filter((r) => r.id !== id && r.name.toLowerCase() !== row.name.toLowerCase());
  if (!writeAll([row, ...rest])) {
    throw new Error("Could not save the layout to local storage.");
  }
  return row;
}

export function removeNamedLayout(id: string): boolean {
  return writeAll(readAll().filter((r) => r.id !== id));
}

export function getNamedLayout(id: string): NamedLayoutSnapshot | null {
  return readAll().find((r) => r.id === id) ?? null;
}
