# Data feeds

Owner paths: `src/data/ohlc.ts`, `src/hooks/useSeriesBars.ts`

## Done

- [x] Synthetic `generateBars` for desk demo

## Next

- [ ] `BarFeed` interface: `{ symbol, interval, from?, to? } → Promise<Bar[]>`
- [ ] Fixture JSON under `fixtures/ohlc/` + unit smoke
- [ ] Adapter stub: HTTP JSON (`/api/bars?...`) documented, not required online
- [ ] Interval remap table (1m/5m/1H/1D) in one module
- [ ] Symbol search uses feed metadata when present

## Nested

- [ ] PulseChain / DEX candle adapter (optional, separate package later)
- [ ] Streaming ticks → bucket into bars
- [ ] Cache + ETag policy
