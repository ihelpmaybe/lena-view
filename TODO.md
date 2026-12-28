# Lena View — priority board (strict order)

> **Agents:** pick work from `starters/open/`: open `INFRA-*` starters by lowest `burn_order`, then `ST-*` starters by lowest `rank` (see `AGENTS.md`). Do **not** invent from this table.  
> Mint: `powershell -NoProfile -File scripts/mint-starters.ps1`  
> Zoom: `ROADMAP.md` · loop: `bots/AGENT-LOOP.md` · optional shortlist: `todos/00-NOW.md`.

Warehouse ranks below — humans edit leaves under `todos/`; starters are what agents consume.

---

## Rank 1 — stop shipping lies (do first)

| # | Lane | Why first |
|---|------|-----------|
| 1.1 | `todos/04-bots.md` | Bots CLI-only; delete desk stubs; smokers trustworthy |
| 1.2 | `todos/01-chart.md` | Zoom/scale/series must be correct before more tools |

## Rank 2 — unlock the product (highest ROI)

| # | Lane | Why |
|---|------|-----|
| 2.1 | `todos/06-data.md` | `BarFeed` + fixture — everything real data hangs on this |
| 2.2 | `todos/05-package.md` | `examples/minimal` — others can embed without the desk |
| 2.3 | `todos/02-tools.md` | **Only the P0 tool set** listed there (Ray, H-line, Fib, …) — not the deep catalog yet |

## Rank 3 — studies people actually use

| # | Lane | Why |
|---|------|-----|
| 3.1 | `todos/03-indicators.md` | RSI/MACD/Stoch pack + settings — daily use |
| 3.2 | `todos/08-docs-eval.md` | Golden eval + CI so loops don’t rot the repo |

## Rank 4 — more chart power (after 1–3 are moving)

| # | Lane | Why |
|---|------|-----|
| 4.1 | `todos/09-multisymbol.md` | Compare / overlay — big desk feel, needs BarFeed |
| 4.2 | `todos/07-ux-polish.md` | Widescreen density, keyboard — polish not features |
| 4.3 | Rest of `todos/02-tools.md` | Remaining common lines/shapes after P0 set |

## Rank 5 — deep grind (park until Rank 4 is thin)

| # | Lane | Why later |
|---|------|-----------|
| 5.1 | `todos/02-tools-fib-patterns.md` | Fib/Gann/Elliott — long tail, low % of users first |
| 5.2 | `todos/11-measure-profile.md` | Volume profile — heavy, after measure basics |
| 5.3 | `todos/10-replay-alerts.md` | Replay/alerts — nice, not blocking embed |

## Rank 6 — scale & ship

| # | Lane | Why last-ish |
|---|------|--------------|
| 6.1 | `todos/12-performance.md` | 50k+ bars — after features exist to stress |
| 6.2 | `todos/13-release-hardening.md` | semver, pack, CI badges |
| 6.3 | `todos/15-recipes.md` | Host recipes — after example app exists |

## Rank 7 — optional satellites (never block core)

| # | Lane | Rule |
|---|------|------|
| 7.1 | `todos/14-pulse-optional.md` | Only after `06-data` BarFeed is real; never required to boot |

---

## Kill / defer (do not promote into NOW)

- External cloud charting, accounts, social networks, brokers
- Bot fleet UI in the desk
- Paying for data to “finish” Rank 2

## Meta

- [ ] Keep `00-NOW` ≤5 leaves, all from the highest open rank
- [ ] `npm run bots:build` when queue meaning changes
- [ ] One leaf → one commit when possible
