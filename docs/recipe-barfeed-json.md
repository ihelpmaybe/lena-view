# Recipe — custom `BarFeed` from JSON

Offline bars as a `BarFeed` (no network required).

## Shape

```ts
import type { BarFeed } from "lena-view";
import { barsFromJson, filterBarsByRange } from "lena-view";
// or: import from your built package feeds entry

const raw = await fetch("/bars/BTCUSD-1H.json").then((r) => r.json());

export const jsonBarFeed: BarFeed = async (req) => {
  const rows = Array.isArray(raw) ? barsFromJson(raw) : barsFromJson(raw.bars ?? []);
  // Optional: branch on req.symbol / req.interval if the file is a map
  return filterBarsByRange(rows, req.from, req.to);
};
```

## Fixture on disk

Use the same OHLC fields as `fixtures/ohlc/*.json`:

```json
[
  { "time": 1700000000, "open": 1, "high": 2, "low": 0.5, "close": 1.5, "volume": 10 }
]
```

## Host wiring

Pass the feed into your loader (desk `createDefaultBarFeed` is fixture/synthetic; replace only in *your* host):

```tsx
const bars = await jsonBarFeed({ symbol: "BTCUSD", interval: "1H" });
return <LenaChart bars={bars} symbol="BTCUSD" interval="1H" /* … */ />;
```

For HTTP + ETag see `docs/barfeed-http-adapter.md` and `docs/barfeed-http-cache.md`.
