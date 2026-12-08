/**
 * Node smoke: feed-attached symbol catalog contract (no full desk import graph).
 */
import assert from "node:assert/strict";
import { getFeedSymbols, mergeFeedSymbolCatalogs, withFeedSymbols } from "./feedSymbols.ts";

const bare = async () => [];
assert.equal(getFeedSymbols(bare), undefined);

const custom = withFeedSymbols(bare, [
  { symbol: "ACME", name: "Acme Labs", exchange: "TEST" },
  { symbol: "BETA", name: "Beta Corp", exchange: "TEST" },
]);
assert.deepEqual(getFeedSymbols(custom)?.map((s) => s.symbol), ["ACME", "BETA"]);

const merged = mergeFeedSymbolCatalogs(
  [{ symbol: "btcusd", name: "Bitcoin", exchange: "CRYPTO" }],
  [{ symbol: "BTCUSD", name: "BTC spot", exchange: "FIXTURE", last: 1 }],
);
assert.equal(merged.length, 1);
assert.equal(merged[0].exchange, "FIXTURE");
assert.equal(merged[0].last, 1);

console.log("symbolCatalogSmoke ok", { custom: getFeedSymbols(custom).length });