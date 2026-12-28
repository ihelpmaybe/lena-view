# Doc index

Keep this list short. Prefer editing existing files over adding new roots.

## Product

| File | Audience |
|------|----------|
| `README.md` | Humans + install |
| `NOTICE` / `LICENSE` / `TRADEMARKS.md` | Legal |
| `PROVENANCE.md` | Origin and licensing of the in-house canvas renderer |
| `SECURITY.md` | Trust / local-only |
| `CONTRIBUTING.md` | PR habits |
| `docs/release-checklist.md` | Pre-tag `typecheck` · `build` · `build:lib` · smokes · `npm pack` |
| `docs/v0.1.0-tag.md` | P0+P1 gate before `v0.1.0` tag (document only) |
| `docs/rpc-polite-usage.md` | Optional RPC — throttle, cache, no desk requirement |
| `bots/PERF.md` | 10k/50k/100k scroll notes · overlay decimation |
| `docs/adr/README.md` | Architecture decision records |
| `docs/canvas-renderer.md` | In-house canvas renderer features and interactions |

## Agent work

| File | Audience |
|------|----------|
| `TODO.md` | Ranked board (source of priority) |
| `todos/00-NOW.md` | Active slice |
| `todos/*.md` | Lane leaves |
| `AGENTS.md` | Hard rules |
| `HANDOFF.md` | Current capability snapshot |
| `docs/compare-series.md` | Compare overlay data path + smoke |
| `docs/import-size-budget.md` | Chart vs root import gzip budgets |
| `docs/barfeed-http-cache.md` | HTTP BarFeed ETag + in-memory cache |
| docs/barfeed-http-adapter.md | Optional GET /api/bars JSON adapter (offline not required) |
| docs/dex-candle-adapter.md | Optional DEX candles in sibling package |
| `CHANGELOG.md` | Keep a Changelog |
| `docs/recipe-dark-host.md` | Dark Vite host · LenaChart only · zero white flash |
| `docs/recipe-nextjs-client.md` | Next.js client-only dynamic import |
| `docs/recipe-barfeed-json.md` | Custom BarFeed from JSON fixtures |
| `docs/recipe-controlled-drawings.md` | Parent-owned drawings state |
| `docs/recipe-theme-tokens.md` | `lena-view/tokens.css` host theming |
| `docs/recipe-theme-tokens.md` | Optional `tokens.css` host theming |
| `docs/recipe-controlled-indicators.md` | Parent-owned indicator list |
| `docs/pulse-barfeed.md` | Optional `createPulseBarFeed` adapter connection |
| `ROADMAP.md` | Horizons (wide) |
| `bots/AGENT-LOOP.md` | Unattended cadence |
| `bots/BUILD-NEXT.json` | Smoker-forced NEXT |

## Do not add

- Second README in nested folders
- Parallel “backlog.md” at repo root
- Bot UI docs (bots are CLI)
