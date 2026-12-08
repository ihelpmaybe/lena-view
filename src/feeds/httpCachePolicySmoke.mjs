#!/usr/bin/env node
/**
 * Node smoke: BarFeed HTTP cache keys, Cache-Control parse, ETag 304 reuse (mock fetch).
 */
import assert from "node:assert/strict";
import {
  barFeedRequestCacheKey,
  createCachedHttpBarFeed,
  HttpBarFeedMemoryCache,
  parseCacheControlMaxAge,
} from "./httpCachePolicy.ts";

assert.equal(barFeedRequestCacheKey({ symbol: "btcusd", interval: "1H" }), "BTCUSD|1H||");
assert.equal(
  barFeedRequestCacheKey({ symbol: "ETH", interval: "5m", from: 100, to: 200 }),
  "ETH|5m|100|200",
);

assert.equal(parseCacheControlMaxAge(null), undefined);
assert.equal(parseCacheControlMaxAge("private, max-age=120"), 120);
assert.equal(parseCacheControlMaxAge("Max-Age=0"), 0);

const sampleBar = { time: 60, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 };
let hits = 0;

const mockFetch = async (_url, init) => {
  hits += 1;
  const inm = init?.headers?.get?.("If-None-Match");
  if (hits === 1) {
    assert.equal(inm, null);
    return {
      ok: true,
      status: 200,
      headers: {
        get: (name) => {
          const n = name.toLowerCase();
          if (n === "etag") return '"v1"';
          if (n === "cache-control") return "max-age=300";
          return null;
        },
      },
      json: async () => ({ bars: [sampleBar] }),
    };
  }
  assert.equal(inm, '"v1"');
  return {
    ok: true,
    status: 304,
    headers: { get: () => null },
    json: async () => {
      throw new Error("304 has no body");
    },
  };
};

const cache = new HttpBarFeedMemoryCache({ maxEntries: 4 });
const feed = createCachedHttpBarFeed("https://example.test", {
  cache,
  fetch: mockFetch,
});

const a = await feed({ symbol: "BTCUSD", interval: "1H" });
assert.equal(a.length, 1);
assert.equal(a[0].close, 1.5);

const b = await feed({ symbol: "BTCUSD", interval: "1H" });
assert.equal(b[0].close, 1.5);
assert.equal(hits, 2);

console.log("httpCachePolicySmoke ok", { hits, cacheKey: barFeedRequestCacheKey({ symbol: "BTCUSD", interval: "1H" }) });