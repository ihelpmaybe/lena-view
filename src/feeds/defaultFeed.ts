import { WATCHLIST } from "../data/markets";
import { withFixtureFallback } from "./fixtureFeed";
import { getFeedSymbols, mergeFeedSymbolCatalogs, withFeedSymbols } from "./feedSymbols";
import { watchlistToFeedMeta } from "./symbolCatalog";
import { createSyntheticBarFeed } from "./syntheticFeed";
import type { BarFeed, BarFeedContext } from "./types";

/** Desk default: fixture hit when `fixtures/ohlc` has the pair; else synthetic. */
export function createDefaultBarFeed(ctx?: BarFeedContext): BarFeed {
  const feed = withFixtureFallback(createSyntheticBarFeed(ctx));
  const demoCatalog = watchlistToFeedMeta(WATCHLIST);
  const merged = mergeFeedSymbolCatalogs(getFeedSymbols(feed), demoCatalog);
  return withFeedSymbols(feed, merged);
}

export const defaultBarFeed = createDefaultBarFeed();