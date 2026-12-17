import { WATCHLIST } from "../data/markets";
import { barsForInterval, generateBars, seriesSeed } from "../data/ohlc";
import type { BarFeed, BarFeedContext } from "./types";
import { filterBarsByRange } from "./range";

function seedPriceFor(symbol: string, ctx?: BarFeedContext): number {
  if (
    ctx?.seedPrice != null &&
    Number.isFinite(ctx.seedPrice) &&
    ctx.seedPrice > 0
  ) {
    return ctx.seedPrice;
  }
  const normalized = symbol.trim().toUpperCase();
  const row = WATCHLIST.find((w) => w.symbol === normalized);
  return row && Number.isFinite(row.last) && row.last > 0 ? row.last : 100;
}

/** Deterministic demo bars (same math as pre-BarFeed desk). */
export function createSyntheticBarFeed(ctx?: BarFeedContext): BarFeed {
  return async ({ symbol, interval, from, to }) => {
    const { count, stepSec } = barsForInterval(interval);
    const seed = seedPriceFor(symbol, ctx);
    const salt = seriesSeed(symbol, interval, seed);
    const bars = generateBars(seed, count, stepSec, salt);
    return filterBarsByRange(bars, from, to);
  };
}
