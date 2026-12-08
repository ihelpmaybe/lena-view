/** Persist compare-symbol order per main chart symbol (localStorage). */

const STORAGE_KEY = "lena-view.compare-order.v1";

function readAll(): Record<string, string[]> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === "object" ? (v as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

export function loadCompareOrder(mainSymbol: string): string[] {
  const row = readAll()[mainSymbol.trim().toUpperCase()];
  return Array.isArray(row) ? row.filter((s) => typeof s === "string") : [];
}

export function saveCompareOrder(mainSymbol: string, order: string[]): void {
  if (typeof localStorage === "undefined") return;
  const all = readAll();
  all[mainSymbol.trim().toUpperCase()] = order;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

/** Keep saved order for active symbols; append new symbols at the end. */
export function sortCompareSymbols(mainSymbol: string, symbols: string[]): string[] {
  if (!symbols.length) return [];
  const saved = loadCompareOrder(mainSymbol);
  const inSaved = saved.filter((s) => symbols.includes(s));
  const extra = symbols.filter((s) => !inSaved.includes(s));
  return [...inSaved, ...extra];
}