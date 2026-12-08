/** Stable accent colors per symbol (compare overlays, watchlist swatches, legend). */
const PALETTE = [
  "#26c6da",
  "#ff9800",
  "#ab47bc",
  "#f0b90b",
  "#e91e63",
  "#66bb6a",
  "#ff7043",
  "#7c4dff",
  "#00bcd4",
  "#8bc34a",
] as const;

function hashSymbolKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Same symbol (+ optional scope) always maps to the same palette entry. */
export function symbolColor(symbol: string, scope = ""): string {
  const key = `${symbol.trim().toUpperCase()}|${scope}`;
  return PALETTE[hashSymbolKey(key) % PALETTE.length];
}