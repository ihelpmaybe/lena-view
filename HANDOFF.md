# Handoff — Lena View 0.1.0

**Job for the next agent:** drain `TODO.md` / `todos/*` without a human watching.
Commit often. Keep BUILD-NEXT empty when clean.

## Run

```bash
npm install
npm run dev            # desk http://127.0.0.1:5190/
npm run smoke:server   # bots  http://127.0.0.1:5191/
# optional continuous: npm run bots:loop
```

Desk right rail → **Bots** → Run now / Build now (hits `/run`).

## What’s already shipped

- Vite/React desk on :5190; LW Charts 5 candlesticks
- Importable package entries: `lena-view`, `lena-view/chart`, `lena-view/components`, styles
- Draw rail + catalog (~100 TV tool names mapped stub/live)
- Tweet paste → chart line at snowflake time (no X API)
- Indicator modal (opens on **Add** catalog); legend remove/hide/period
- Price scale ⚙ (Auto / Log / % / Invert) bottom-right
- Logo menu: Chart / About / Symbol
- Bot fleet: smokerLogic, smokerUi, smokerTools, builder + smoke-server `/run`
- RSI catalog visibility fix (modal defaults to catalog tab)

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
| smokerUi | `bots/smoke-ui.mjs` + `src/bots/inPageSmoke.ts` | Desk interactions |
| smokerTools | `bots/smoke-tools.mjs` | Tweet pin · catalog · pkg |
| builder | `bots/builder.mjs` | Auto-close safe checks → `bots/BUILD-NEXT.json` |

Next agent: if `BUILD-NEXT.json` has items, **that is NEXT**, then resume `TODO.md`.
