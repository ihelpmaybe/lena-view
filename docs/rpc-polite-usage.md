# RPC polite usage (optional Pulse / Ethereum)

Chain RPC is **optional**. Lena View cold-boots on fixtures and synthetic bars. When you add a live feed, treat shared and home RPC endpoints as scarce.

## Defaults

- Desk and HTTP adapters do **not** hammer a node on mount.
- Prefer **your** RPC (`rpc.json`, env, or UI paste) in the host app — public endpoints are failover only.
- Local or self-hosted LAN node (for example `http://127.0.0.1:8545`) when configured by the host — not a public scraper target.

## Do

| Practice | Why |
|----------|-----|
| Batch `eth_call` / `eth_getLogs` with narrow block ranges | Fewer round trips |
| Cache bar snapshots server-side or in `createCachedHttpBarFeed` | Browser does not refetch full history every pan |
| Back off on 429 / 503 (exponential, cap ~30s) | Good neighbor on public endpoints |
| Use fixtures in CI and offline smoke | No network gate on green builds |
| One in-flight history request per symbol+interval | Cancel superseded fetches on symbol change |

## Do not

- Poll `eth_blockNumber` every second from every tab
- Walk entire chain history in the browser on each reload
- Point the desk default at a public RPC with no override path
- Run open-ended `getLogs` without `fromBlock` / `toBlock` bounds

## HTTP BarFeed

Optional JSON adapter (`docs/barfeed-http-adapter.md`) should implement range queries and cache headers. Client-side `barfeed-http-cache.md` reduces duplicate GETs — it is not a substitute for server rate limits.

## DEX / Pulse candles

Live DEX candle plumbing stays **out of core** until a sibling adapter ships (`docs/dex-candle-adapter.md`). When wired, same rules: throttle, cache, custom RPC first, never required for desk boot.