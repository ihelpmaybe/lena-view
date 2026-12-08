import { WATCHLIST, type WatchItem } from "../data/markets";
import type { BarFeed, FeedSymbolMeta } from "./types";
import { getFeedSymbols } from "./feedSymbols";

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
  const known = WATCHLIST.find((w) => w.symbol === meta.symbol);
  return {
    symbol: meta.symbol,
    name: meta.name ?? known?.name ?? meta.symbol,
    exchange: meta.exchange ?? known?.exchange ?? "—",
    last: meta.last ?? known?.last ?? 100,
    changePct: meta.changePct ?? known?.changePct ?? 0,
  };
}

/** Desk symbol search / watchlist rows: feed catalog when present, else built-in markets. */
export function watchlistFromFeed(feed?: BarFeed): WatchItem[] {
  const meta = getFeedSymbols(feed);
  if (!meta?.length) return WATCHLIST;
  return meta.map(feedMetaToWatchItem);
}

export function filterWatchlist(rows: WatchItem[], query: string): WatchItem[] {
  const s = query.trim().toLowerCase();
  if (!s) return rows;
  return rows.filter(
    (w) =>
      w.symbol.toLowerCase().includes(s) ||
      w.name.toLowerCase().includes(s) ||
      w.exchange.toLowerCase().includes(s),
  );
}