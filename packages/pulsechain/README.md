# lena-view-pulsechain

Optional PulseChain (chain ID 369) and DEX candle adapter. It has no runtime dependencies and needs no credentials. The returned feed is compatible with Lena View's `BarFeed`.

From the Lena View repository root:

```powershell
npx tsc -p packages/pulsechain/tsconfig.json
node --experimental-strip-types --test packages/pulsechain/test/adapter.test.mjs packages/pulsechain/test/pulse-feed.test.mjs
```

Install the built package into a host application with `npm install /path/to/lena-view/packages/pulsechain`.

## JSON-RPC

```ts
import { createDexCandleBarFeed } from "lena-view-pulsechain";

const feed = createDexCandleBarFeed({
  rpcUrl: "http://127.0.0.1:8545",
  resolvePool: (symbol) => {
    if (symbol === "PLS") {
      return {
        address: "0x1111111111111111111111111111111111111111", // replace with your pair address
        baseToken: 0,
        protocol: "v2",
      };
    }
    return undefined;
  },
});

const bars = await feed({ symbol: "PLS", interval: "1H" });
```

`resolvePool` may also return an address string. Alternatively, pass a `pools` object mapping symbols to pools. An Ethereum-style address used directly as the symbol is treated as a pool address.

The adapter reads Uniswap V2-compatible swap events (including PulseX V2) or Uniswap V3 swap events, reads token decimals, and aggregates trades into candles. Price is quote tokens per base token; volume is measured in base tokens. Intervals without trades produce no candles.

By default, a request scans the latest 2,000 blocks. Set `lookbackBlocks` to change this. `from` and `to` are inclusive Unix-second bounds and are mapped to blocks by binary search. Requests exceeding `maxBlocks` (20,000 by default) fail with an explanation; use a narrower range or an HTTP indexer for longer histories. Set `chainId` to use another compatible chain.

## HTTP candles

```ts
const feed = createDexCandleBarFeed({
  httpUrl: "http://127.0.0.1:8080",
});
```

The adapter requests `/api/bars?symbol=...&interval=...`, adding `from`, `to`, and `pool` when available. Change the path with `httpPath`. The service returns an array of OHLCV bars or `{ "bars": [...] }`, with timestamps in Unix seconds.

## Request limits

- Creating a feed makes no requests.
- Results are cached for 15 seconds; configure `cacheTtlMs` or call `feed.clearCache()`.
- Requests for the same symbol and interval are serialized.
- HTTP 429 and 503 responses are retried with exponential backoff.
- Pass `signal` in a request to cancel it. Each HTTP request also has a timeout.
- There is no polling and no default public endpoint.
