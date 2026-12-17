import { WATCHLIST, type WatchItem } from "../data/markets.ts";
import type { BarFeed, FeedSymbolMeta } from "./types.ts";
import { getFeedSymbols, mergeFeedSymbolCatalogs } from "./feedSymbols.ts";

export function watchlistToFeedMeta(list: WatchItem[]): FeedSymbolMeta[] {
  return list.map((w) => ({
    symbol: w.symbol,
    name: w.name,
    exchange: w.exchange,
    last: w.last,
    changePct: w.changePct,
  }));
}

export function feedMetaToWatchItem(meta: FeedSymbolMeta): WatchItem {
  const symbol = meta.symbol.trim().toUpperCase();
  const known = WATCHLIST.find((w) => w.symbol === symbol);
  const last =
    typeof meta.last === "number" && Number.isFinite(meta.last)
      ? meta.last
      : (known?.last ?? 100);
  const changePct =
    typeof meta.changePct === "number" && Number.isFinite(meta.changePct)
      ? meta.changePct
      : (known?.changePct ?? 0);
  return {
    symbol,
    name: meta.name?.trim() || known?.name || symbol,
    exchange: meta.exchange?.trim() || known?.exchange || "—",
    last,
    changePct,
  };
}

/** Desk symbol search / watchlist rows: feed catalog when present, else built-in markets. */
export function watchlistFromFeed(feed?: BarFeed): WatchItem[] {
  const meta = getFeedSymbols(feed);
  if (!meta?.length) return WATCHLIST;
  const deduped = mergeFeedSymbolCatalogs(meta);
  return deduped.length ? deduped.map(feedMetaToWatchItem) : WATCHLIST;
}

export function filterWatchlist(rows: WatchItem[], query: string): WatchItem[] {
  const s = (query ?? "").trim().toLowerCase();
  if (!s) return rows;
  return rows.filter(
    (w) =>
      (w.symbol ?? "").toLowerCase().includes(s) ||
      (w.name ?? "").toLowerCase().includes(s) ||
      (w.exchange ?? "").toLowerCase().includes(s),
  );
}
