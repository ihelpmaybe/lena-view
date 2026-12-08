import type { BarFeed, FeedSymbolMeta } from "./types";

export type BarFeedWithSymbols = BarFeed & { symbols?: FeedSymbolMeta[] };

/** Attach a symbol catalog to a BarFeed (thin host adapter; no extra fetch). */
export function withFeedSymbols(feed: BarFeed, symbols: FeedSymbolMeta[]): BarFeed {
  const out = feed as BarFeedWithSymbols;
  out.symbols = symbols;
  return out;
}

export function getFeedSymbols(feed: BarFeed | undefined): FeedSymbolMeta[] | undefined {
  if (!feed) return undefined;
  const syms = (feed as BarFeedWithSymbols).symbols;
  return syms?.length ? syms : undefined;
}

/** Union catalogs by symbol; later lists enrich missing fields on earlier rows. */
export function mergeFeedSymbolCatalogs(
  ...lists: (FeedSymbolMeta[] | undefined)[]
): FeedSymbolMeta[] {
  const bySym = new Map<string, FeedSymbolMeta>();
  for (const list of lists) {
    if (!list?.length) continue;
    for (const row of list) {
      const key = row.symbol.trim().toUpperCase();
      if (!key) continue;
      const prev = bySym.get(key);
      bySym.set(key, prev ? { ...prev, ...row, symbol: row.symbol.trim().toUpperCase() } : { ...row, symbol: row.symbol.trim().toUpperCase() });
    }
  }
  return [...bySym.values()];
}