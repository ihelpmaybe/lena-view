# BarFeed HTTP cache and ETag policy

Optional layer for hosts that serve candles from their own HTTP JSON API (`/api/bars`). The desk default stays fixture → synthetic; nothing here calls paid market data.

## Contract

Same as `createHttpBarFeed`:

- `GET ${baseUrl}/api/bars?symbol=…&interval=…&from=…&to=…`
- Body: `Bar[]` or `{ bars: Bar[] }`

## Policy (client)

| Mechanism | Behavior |
|-----------|----------|
| Cache key | `SYMBOL|interval|from|to` (symbol uppercased via `feedKey`) |
| `ETag` | Stored per key; next request sends `If-None-Match` |
| `304 Not Modified` | Returns last stored bars for that key (no JSON parse) |
| `Cache-Control: max-age=N` | Entry expires after N seconds; stale entries refetch without `If-None-Match` until a new `ETag` is stored |
| Cap | Default 32 keys; oldest evicted when over cap |

`defaultMaxAgeSec` (default **0**) applies when the server omits `max-age`. With **0**, only `ETag` / `304` avoids repeat downloads; time-based freshness is off unless the host sends `Cache-Control`.

## Usage

```ts
import { createCachedHttpBarFeed, createHttpBarFeed } from "lena-view";

// No cache (every load hits the network)
const plain = createHttpBarFeed("https://charts.example");

// In-memory cache + ETag revalidation
const cached = createCachedHttpBarFeed("https://charts.example", {
  policy: { maxEntries: 64, defaultMaxAgeSec: 60 },
});

const bars = await cached({ symbol: "BTCUSD", interval: "1H", from: 1_700_000_000 });
```

Inject `fetch` in tests or custom agents:

```ts
createCachedHttpBarFeed(baseUrl, { fetch: myFetch });
```

## Server recommendations (your host)

1. Return a stable `ETag` for a given symbol/interval/range payload (hash of serialized bars is enough).
2. Honor `If-None-Match` with `304` when unchanged.
3. Set `Cache-Control: private, max-age=…` for completed history; shorter `max-age` for the latest incomplete bar if you merge live updates.
4. Do not rely on browser HTTP cache alone — embedders may run in contexts where `fetch` cache mode differs; this module keeps an explicit in-memory map.

## Modules

| File | Role |
|------|------|
| `src/feeds/httpFeed.ts` | URL builder + uncached adapter |
| `src/feeds/httpCachePolicy.ts` | Keys, `Cache-Control` parse, memory cache, `createCachedHttpBarFeed` |
| `src/feeds/httpCachePolicySmoke.mjs` | Offline smoke (mock `fetch`) |

## Smoke

```bash
node --experimental-strip-types src/feeds/httpCachePolicySmoke.mjs
```