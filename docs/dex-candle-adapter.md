# PulseChain / DEX candle adapter (optional · separate package)

Lena View’s candle rail is the `BarFeed` contract (`src/feeds/`). The desk ships fixture + synthetic (+ optional HTTP JSON). The **PulseChain / DEX candle adapter** lives in the separate [`packages/pulsechain`](../packages/pulsechain/README.md) package so the chart stays:

- offline-first for CI and cold open
- free of a second RPC / indexer stack inside `lena-view`
- polite about LAN Lite RPC (host apps may inject feeds)

## Usage

```ts
import { createDexCandleBarFeed } from "lena-view-pulsechain";
import type { BarFeed } from "lena-view";

const feed: BarFeed = createDexCandleBarFeed({
  rpcUrl: "http://127.0.0.1:8545",
  resolvePool: (symbol) => pools[symbol],
});
```

`pools` maps chart symbols to DEX pair addresses. The adapter also accepts `httpUrl` for an HTTP candle service. Neither interface requires credentials.

Hosts wire that feed the same way as `createHttpBarFeed`, or use `createPulseBarFeed` from `lena-view` (see [pulse-barfeed.md](./pulse-barfeed.md)). Do not import DEX SDKs into `lena-view` core.

## Status

Implemented in `packages/pulsechain`. See its README for configuration, limits, build instructions, and tests.
