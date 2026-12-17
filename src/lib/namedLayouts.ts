import type { ChartLayout } from "../hooks/useDeskState";
import type { ActiveIndicator } from "../chart/types";

const STORAGE_KEY = "lena-view.named-layouts.v1";
const MAX = 16;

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
  indicators: Array<Pick<ActiveIndicator, "name" | "pane" | "period" | "period2" | "signalPeriod" | "stdDev">>;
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
      out.push({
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
      });
      if (out.length >= MAX) break;
    }
    return out;
  } catch {
    return [];
  }
}

function writeAll(rows: NamedLayoutSnapshot[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX)));
  } catch {
    /* quota / private mode */
  }
}

export function listNamedLayouts(): NamedLayoutSnapshot[] {
  return readAll();
}

export function saveNamedLayout(
  input: Omit<NamedLayoutSnapshot, "id" | "savedAt"> & { id?: string },
): NamedLayoutSnapshot {
  const id = input.id?.trim() || `lay_${Date.now().toString(36)}`;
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
  writeAll([row, ...rest]);
  return row;
}

export function removeNamedLayout(id: string): void {
  writeAll(readAll().filter((r) => r.id !== id));
}

export function getNamedLayout(id: string): NamedLayoutSnapshot | null {
  return readAll().find((r) => r.id === id) ?? null;
}
