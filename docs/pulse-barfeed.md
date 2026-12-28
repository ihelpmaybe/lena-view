# Pulse BarFeed (optional)

Desk boot **never** requires chain. Core feeds: fixture, synthetic, optional HTTP JSON (`docs/barfeed-http-adapter.md`).

```ts
import { createPulseBarFeed } from "lena-view";

const pulse = createPulseBarFeed({
  rpcUrl: "http://127.0.0.1:8545",
  pools: {
    PLS: "0x1111111111111111111111111111111111111111", // replace with your pair address
  },
});
const bars = await pulse({ symbol: "PLS", interval: "1H" });

const indexed = createPulseBarFeed({ httpUrl: "http://127.0.0.1:8080" });
```

`createPulseBarFeed()` without an endpoint returns no bars and performs no network requests. When configured, the first request lazily loads the optional `lena-view-pulsechain` package. The Lena View repository's Vite configuration resolves this package locally. In Node, an installed optional package is loaded at runtime. Browser hosts using the built Lena View library can provide an import map for `lena-view-pulsechain`, or pass its factory directly:

```ts
import { createDexCandleBarFeed } from "lena-view-pulsechain";

const pulse = createPulseBarFeed({
  httpUrl: "http://127.0.0.1:8080",
  adapter: createDexCandleBarFeed,
});
```

If the optional package cannot be loaded, a configured request rejects with an explanatory error. See [dex-candle-adapter.md](./dex-candle-adapter.md) and [rpc-polite-usage.md](./rpc-polite-usage.md).
