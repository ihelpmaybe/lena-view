# HTTP JSON BarFeed adapter (optional)

Lena View’s desk defaults to **fixture / synthetic** feeds so charts work offline. Hosts that already expose OHLC over HTTP can plug in the optional adapter — it is **not** required to run the product.

## Endpoint

```http
GET {baseUrl}/api/bars?symbol=BTCUSD&interval=1H&from=1700000000&to=1700100000
```

| Query | Required | Notes |
|-------|----------|--------|
| `symbol` | yes | Host ticker id |
| `interval` | yes | Same strings as desk intervals (`1`, `5`, `1H`, `1D`, …) |
| `from` / `to` | no | Unix seconds; adapter still filters client-side if the server ignores them |

Build the URL with `barsApiUrl(baseUrl, request)` from `src/feeds/httpFeed.ts`. Consumers of the published package can let `createHttpBarFeed` build the request URL.

## Response shapes

Either:

```json
[
  { "time": 1700000000, "open": 1, "high": 2, "low": 0.5, "close": 1.5, "volume": 10 }
]
```

or:

```json
{
  "bars": [
    { "time": 1700000000, "open": 1, "high": 2, "low": 0.5, "close": 1.5, "volume": 10 }
  ]
}
```

`time` is bar open as Unix seconds (Lena View `UTCTimestamp`).

## Wire-up

```ts
// Both adapters are exported by the root "lena-view" package entry.
import { createHttpBarFeed, createCachedHttpBarFeed } from "lena-view";

const feed = createHttpBarFeed("https://localhost:8787");
// optional: ETag / Cache-Control memory cache — see barfeed-http-cache.md
const cached = createCachedHttpBarFeed("https://localhost:8787");
```

Pass the feed into your host’s bar loader. The Lena desk does **not** call this adapter unless you configure it.

## Honesty

- Online HTTP is optional. Fixture keys keep CI and cold-open green without a network.
- Do not point this at any SaaS chart API.
- Cache policy helpers live in `httpCachePolicy.ts` (`docs/barfeed-http-cache.md`).
