/**
 * Node smoke: feed-attached symbol catalog contract (no full desk import graph).
 */
import assert from "node:assert/strict";
import { getFeedSymbols, mergeFeedSymbolCatalogs, withFeedSymbols } from "./feedSymbols.ts";
import { filterWatchlist, watchlistFromFeed } from "./symbolCatalog.ts";
import { generateBars, seriesSeed, toHeikinAshi } from "../data/ohlc.ts";

const bare = async () => [];
assert.equal(getFeedSymbols(bare), undefined);

const custom = withFeedSymbols(bare, [
  { symbol: "ACME", name: "Acme Labs", exchange: "TEST" },
  { symbol: "acme", exchange: "DUP", last: 42 },
  { symbol: "   ", name: "blank" },
  { symbol: "BETA", name: "Beta Corp", exchange: "TEST" },
]);
assert.deepEqual(getFeedSymbols(custom)?.map((s) => s.symbol), ["ACME", "BETA"]);
assert.equal(getFeedSymbols(custom)?.[0]?.last, 42);

const merged = mergeFeedSymbolCatalogs(
  [{ symbol: "btcusd", name: "Bitcoin", exchange: "CRYPTO" }],
  [{ symbol: "BTCUSD", name: "BTC spot", exchange: "FIXTURE", last: 1 }],
);
assert.equal(merged.length, 1);
assert.equal(merged[0].exchange, "FIXTURE");
assert.equal(merged[0].last, 1);

// Watchlist dedupe + whitespace-only / case-insensitive filtering
const rows = watchlistFromFeed(custom);
assert.equal(rows.length, 2);
assert.equal(filterWatchlist(rows, "   ").length, 2);
assert.equal(filterWatchlist(rows, "aCmE").length, 1);
assert.equal(filterWatchlist(rows, "beta corp").length, 1);

// OHLC edge cases: zero/negative seed, count === 0, Heikin Ashi on 0 & 1 bar, deterministic seed
assert.deepEqual(generateBars(100, 0, 3600, 1), []);
assert.deepEqual(generateBars(100, -5, 3600, 1), []);
const zeroSeedBars = generateBars(0, 5, 3600, 1);
const negSeedBars = generateBars(-25, 5, 3600, 1);
assert.equal(zeroSeedBars.length, 5);
assert.equal(negSeedBars.length, 5);
assert.ok(zeroSeedBars.every((b) => Number.isFinite(b.close) && b.low > 0 && b.high >= b.low));
assert.equal(seriesSeed("btcusd", "1H", 100), seriesSeed("BTCUSD", "1H", 100));
assert.ok(Number.isFinite(seriesSeed("BTCUSD", "1H", Number.NaN)));
assert.deepEqual(toHeikinAshi([]), []);
assert.equal(toHeikinAshi([zeroSeedBars[0]]).length, 1);

console.log("symbolCatalogSmoke ok", { custom: getFeedSymbols(custom).length });