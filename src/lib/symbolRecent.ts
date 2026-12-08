const STORAGE_KEY = "lena-view.symbol-recent.v1";
const MAX = 8;

function readAll(): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter((s) => typeof s === "string").map((s) => s.trim().toUpperCase());
  } catch {
    return [];
  }
}

function writeAll(symbols: string[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols.slice(0, MAX)));
}

export function loadSymbolRecent(): string[] {
  return readAll();
}

/** Bump symbol to front; returns new list. */
export function pushSymbolRecent(symbol: string): string[] {
  const sym = symbol.trim().toUpperCase();
  if (!sym) return readAll();
  const rest = readAll().filter((s) => s !== sym);
  const next = [sym, ...rest].slice(0, MAX);
  writeAll(next);
  return next;
}