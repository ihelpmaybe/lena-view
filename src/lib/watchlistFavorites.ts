const STORAGE_KEY = "lena-view.watchlist-favorites.v1";
const MAX = 64;

function readAll(): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter((s): s is string => typeof s === "string" && s.length > 0).slice(0, MAX);
  } catch {
    return [];
  }
}

function writeAll(symbols: string[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols.slice(0, MAX)));
  } catch {
    /* quota / private mode */
  }
}

export function loadWatchlistFavorites(): string[] {
  return readAll();
}

export function saveWatchlistFavorites(symbols: string[]): string[] {
  const next = [...new Set(symbols.map((s) => s.trim()).filter(Boolean))].slice(0, MAX);
  writeAll(next);
  return next;
}

export function isWatchlistFavorite(symbol: string, favorites: string[]): boolean {
  return favorites.includes(symbol);
}

export function toggleWatchlistFavorite(symbol: string, favorites: string[]): string[] {
  const on = favorites.includes(symbol);
  const next = on ? favorites.filter((s) => s !== symbol) : [...favorites, symbol];
  return saveWatchlistFavorites(next);
}
