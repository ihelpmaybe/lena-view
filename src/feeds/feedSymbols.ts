import type { BarFeed, FeedSymbolMeta } from "./types.ts";

export type BarFeedWithSymbols = BarFeed & { symbols?: FeedSymbolMeta[] };

/** Attach a deduplicated symbol catalog to a BarFeed without mutating the underlying feed reference. */
export function withFeedSymbols(feed: BarFeed, symbols: FeedSymbolMeta[]): BarFeed {
  const out: BarFeedWithSymbols = (req) => feed(req);
  out.symbols = mergeFeedSymbolCatalogs(symbols);
  return out;
}

export function getFeedSymbols(feed: BarFeed | undefined): FeedSymbolMeta[] | undefined {
  if (!feed) return undefined;
  const syms = (feed as BarFeedWithSymbols).symbols;
  return syms?.length ? syms : undefined;
}

/** Union catalogs by symbol; later lists enrich or override defined fields on earlier rows. */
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
      const merged: FeedSymbolMeta = prev
        ? {
            symbol: key,
            ...(row.name !== undefined || prev.name !== undefined
              ? { name: row.name ?? prev.name }
              : {}),
            ...(row.exchange !== undefined || prev.exchange !== undefined
              ? { exchange: row.exchange ?? prev.exchange }
              : {}),
            ...(row.last !== undefined || prev.last !== undefined
              ? { last: row.last ?? prev.last }
              : {}),
            ...(row.changePct !== undefined || prev.changePct !== undefined
              ? { changePct: row.changePct ?? prev.changePct }
              : {}),
          }
        : { ...row, symbol: key };
      bySym.set(key, merged);
    }
  }
  return [...bySym.values()];
}
