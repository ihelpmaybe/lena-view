/** Persist compare-symbol order per main chart symbol (localStorage). */

const STORAGE_KEY = "lena-view.compare-order.v1";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function readAll(): Record<string, string[]> {
  const out = Object.create(null) as Record<string, string[]>;
  if (typeof localStorage === "undefined") return out;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return out;
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return out;
    for (const [key, val] of Object.entries(v as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key) || !Array.isArray(val)) continue;
      out[key] = val.filter((s): s is string => typeof s === "string");
    }
    return out;
  } catch {
    return out;
  }
}

export function loadCompareOrder(mainSymbol: string): string[] {
  const key = mainSymbol.trim().toUpperCase();
  if (!key || FORBIDDEN_KEYS.has(key)) return [];
  const all = readAll();
  const row = Object.prototype.hasOwnProperty.call(all, key) ? all[key] : undefined;
  return Array.isArray(row) ? row : [];
}

export function saveCompareOrder(mainSymbol: string, order: string[]): void {
  if (typeof localStorage === "undefined") return;
  const key = mainSymbol.trim().toUpperCase();
  if (!key || FORBIDDEN_KEYS.has(key)) return;
  const all = readAll();
  all[key] = order.filter((s) => typeof s === "string");
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    /* quota / private mode */
  }
}

/** Keep saved order for active symbols; append new symbols at the end. */
export function sortCompareSymbols(mainSymbol: string, symbols: string[]): string[] {
  if (!symbols.length) return [];
  const saved = loadCompareOrder(mainSymbol);
  const inSaved = saved.filter((s) => symbols.includes(s));
  const extra = symbols.filter((s) => !inSaved.includes(s));
  return [...inSaved, ...extra];
}