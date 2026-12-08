# PulseChain / DEX candle adapter (optional · separate package)

Lena View’s candle rail is the `BarFeed` contract (`src/feeds/`). The desk ships fixture + synthetic (+ optional HTTP JSON). A **PulseChain / DEX candle adapter** is intentionally **out of this package** so the chart stays:

- offline-first for CI and cold open
- free of a second RPC / indexer stack inside `lena-view`
- polite about LAN Lite RPC (host apps may inject feeds)

## Intended shape (later package)

```ts
import type { BarFeed } from "lena-view";

/** Example only — live in a sibling package, not required here. */
export function createDexCandleBarFeed(opts: {
  rpcUrl: string;
  /** pair / pool id → symbol mapping */
  resolvePool: (symbol: string) => string;
}): BarFeed;
```

Hosts wire that feed the same way as `createHttpBarFeed`. Do not import DEX SDKs into `lena-view` core.

## Status

Documented and deferred. See `todos/06-data.md`. No runtime DEX dependency in this repo.
