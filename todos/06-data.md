# Data feeds

Owner paths: `src/data/ohlc.ts`, `src/hooks/useSeriesBars.ts`

## Done

- [x] Synthetic `generateBars` for desk demo

## Next

- [x] `BarFeed` interface: `{ symbol, interval, from?, to? } → Promise<Bar[]>`
- [x] Fixture JSON under `fixtures/ohlc/` + unit smoke
- [x] Adapter stub: HTTP JSON (`/api/bars?...`) documented, not required online
- [x] Interval remap table — `src/data/intervals` + feeds re-export
- [x] Symbol search uses feed metadata when present

## Nested

- [x] PulseChain / DEX candle adapter (optional, separate package later) — documented in `docs/dex-candle-adapter.md`; not in core package
- [x] Streaming ticks → bucket into bars (`src/feeds/tickBucket.ts`)
- [x] Cache + ETag policy (`src/feeds/httpCachePolicy.ts`, `docs/barfeed-http-cache.md`)
