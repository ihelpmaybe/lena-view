import { getFeedSymbols, mergeFeedSymbolCatalogs, withFeedSymbols } from "./feedSymbols";
import type { BarFeed } from "./types";
import { filterBarsByRange } from "./range";
import { listFixtureSymbolMetas, loadFixtureBarsFor } from "./fixtureLoader";

/** Offline OHLC from `fixtures/ohlc/*.json` (loaded lazily on first request). */
export function createFixtureBarFeed(): BarFeed {
  const feed: BarFeed = async ({ symbol, interval, from, to }) => {
    const bars = await loadFixtureBarsFor(symbol, interval);
    if (!bars) return [];
    return filterBarsByRange(bars, from, to);
  };
  return withFeedSymbols(feed, listFixtureSymbolMetas());
}

/** Fixture when present; otherwise delegates. */
export function withFixtureFallback(fallback: BarFeed): BarFeed {
  const fixture = createFixtureBarFeed();
  const feed: BarFeed = async (req) => {
    const fixed = await fixture(req);
    if (fixed.length > 0) return fixed;
    return fallback(req);
  };
  const merged = mergeFeedSymbolCatalogs(getFeedSymbols(fixture), getFeedSymbols(fallback));
  return merged.length ? withFeedSymbols(feed, merged) : feed;
}