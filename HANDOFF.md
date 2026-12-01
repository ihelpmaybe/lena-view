# Handoff — Lena View 0.1.0

**Job for the next agent:** drain `ROADMAP.md` → `TODO.md` → `todos/*` forever
(see `todos/FOREVER.md`). Commit often. Refill `00-NOW` when thin. Keep BUILD-NEXT
honest.

## Run

```bash
npm install
npm run dev            # desk http://127.0.0.1:5190/
npm run smoke:server   # bots  http://127.0.0.1:5191/
# optional continuous: npm run bots:loop
```

Bots are **CLI / :5191 only** — never a right-rail panel in the desk.

## What’s already shipped

- Vite/React desk on :5190; LW Charts 5 candlesticks
- Importable package entries: `lena-view`, `lena-view/chart`, `lena-view/components`, styles
- Draw rail + catalog (~100 TV tool names mapped stub/live)
- Tweet paste → chart line at snowflake time (no X API)
- Indicator modal (opens on **Add** catalog); legend remove/hide/period
- Price scale ⚙ (Auto / Log / % / Invert) bottom-right
- Logo menu: Chart / About / Symbol
- CLI bots: smokerLogic, smokerUi, smokerTools, builder + smoke-server `/run`
- RSI catalog visibility fix (modal defaults to catalog tab)
- Bot fleet UI **removed** from the product desk (watchlist is default right tab)

## Known gaps (see todos/)

- Many catalog tools are **stubs** — need real draw implementations
- UI smoker needs Chromium *or* in-page crawl; Playwright optional
- Real market data feed not wired (synthetic bars)
- Package consumer docs / examples thin
- Horizontal scroll / tool polish still listed under tools lane

## Bot contract

| Bot | Script | Job |
|-----|--------|-----|
| smokerLogic | `bots/smoke-logic.mjs` | Math + module presence |
| smokerUi | `bots/smoke-ui.mjs` | Desk interactions (Playwright optional) |
| smokerTools | `bots/smoke-tools.mjs` | Tweet pin · catalog · pkg |
| builder | `bots/builder.mjs` | Auto-close safe checks → `bots/BUILD-NEXT.json` |

Next agent: if `BUILD-NEXT.json` has items, **that is NEXT**, then resume `TODO.md`.
