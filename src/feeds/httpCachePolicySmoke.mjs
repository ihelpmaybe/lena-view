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

// Mutation of returned bars must not corrupt cache
b[0].close = 9999;
const bAgain = await feed({ symbol: "BTCUSD", interval: "1H" });
assert.equal(bAgain[0].close, 1.5);

// Empty-string key eviction must not infinite-loop LRU
const tinyCache = new HttpBarFeedMemoryCache({ maxEntries: 1 });
tinyCache.set("", { bars: [sampleBar] });
tinyCache.set("BTCUSD|1H||", { bars: [sampleBar] });
assert.equal(tinyCache.get(""), undefined);
assert.ok(tinyCache.get("BTCUSD|1H||"));

// Stale out-of-order response must not overwrite newer cache entry
let releaseFirst;
let raceCalls = 0;
const raceCache = new HttpBarFeedMemoryCache({ maxEntries: 4 });
const raceFeed = createCachedHttpBarFeed("https://example.test", {
  cache: raceCache,
  fetch: async () => {
    raceCalls += 1;
    if (raceCalls === 1) {
      await new Promise((r) => {
        releaseFirst = r;
      });
      return {
        ok: true,
        status: 200,
        headers: { get: (n) => (n.toLowerCase() === "etag" ? '"old"' : null) },
        json: async () => ({ bars: [{ ...sampleBar, close: 1.1 }] }),
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: (n) => (n.toLowerCase() === "etag" ? '"new"' : null) },
      json: async () => ({ bars: [{ ...sampleBar, close: 1.9 }] }),
    };
  },
});
const p1 = raceFeed({ symbol: "ETHUSD", interval: "1H" });
const p2 = raceFeed({ symbol: "ETHUSD", interval: "1H" });
await p2;
releaseFirst();
await p1;
assert.equal(raceCache.get("ETHUSD|1H||")?.etag, '"new"');
assert.equal(raceCache.get("ETHUSD|1H||")?.bars[0].close, 1.9);

// Malformed / non-finite OHLC bars must fail fast
const badBarFeed = createCachedHttpBarFeed("https://example.test", {
  fetch: async () => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    json: async () => ({ bars: [{ time: 60, open: 1, high: 0.5, low: 2, close: 1.5, volume: 1 }] }),
  }),
});
await assert.rejects(() => badBarFeed({ symbol: "BAD", interval: "1H" }), /OHLC/);

console.log("httpCachePolicySmoke ok", { hits, cacheKey: barFeedRequestCacheKey({ symbol: "BTCUSD", interval: "1H" }) });