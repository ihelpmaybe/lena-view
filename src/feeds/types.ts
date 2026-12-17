import type { Bar } from "../data/ohlc";

/** Request passed to every BarFeed adapter. */
export type BarFeedRequest = {
  symbol: string;
  interval: string;
  from?: number;
  to?: number;
  /** Optional abort signal for cancelling in-flight remote requests. */
  signal?: AbortSignal;
};

/** Stable candle rail: symbol + interval (+ optional range) → bars. */
export type BarFeed = (request: BarFeedRequest) => Promise<Bar[]>;

export type BarFeedContext = {
  /** Last traded price when the host knows it (desk watchlist). */
  seedPrice?: number;
};

/** Optional symbol catalog a BarFeed adapter may expose for search / watchlists. */
export type FeedSymbolMeta = {
  symbol: string;
  name?: string;
  exchange?: string;
  last?: number;
  changePct?: number;
};
