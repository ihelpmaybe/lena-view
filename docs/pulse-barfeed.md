# Pulse BarFeed (optional stub)

Desk boot **never** requires chain. Core feeds: fixture, synthetic, optional HTTP JSON (`docs/barfeed-http-adapter.md`).

```ts
import { createPulseBarFeed, PULSE_BAR_FEED_STUB_NOTE } from "lena-view";

const pulse = createPulseBarFeed({ rpcUrl: "http://192.168.1.158:8545" });
const bars = await pulse({ symbol: "PLS", interval: "1H" }); // [] in-core
```

`createPulseBarFeed` implements `BarFeed` but returns **no bars** — hosts swap in a sibling DEX candle package or HTTP JSON when ready. See `docs/dex-candle-adapter.md` · `docs/rpc-polite-usage.md` · `PULSE_BAR_FEED_STUB_NOTE`.