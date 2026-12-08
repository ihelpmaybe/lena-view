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

function readAll(): NamedLayoutSnapshot[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter(
      (row): row is NamedLayoutSnapshot =>
        !!row &&
        typeof row === "object" &&
        typeof (row as NamedLayoutSnapshot).id === "string" &&
        typeof (row as NamedLayoutSnapshot).name === "string",
    );
  } catch {
    return [];
  }
}

function writeAll(rows: NamedLayoutSnapshot[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX)));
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
