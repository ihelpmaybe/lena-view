# Handoff — Lena View 0.1.0

**Next agent:** follow `TODO.md` Rank 1→7. Active leaves: `todos/00-NOW.md`.  
Cadence: `bots/AGENT-LOOP.md`. Smoker override: `bots/BUILD-NEXT.json`.

## Run

```bash
npm install
npm run dev            # http://127.0.0.1:5190/
npm run smoke:server   # http://127.0.0.1:5191/  (CLI bots only)
```

## Shipped

- Desk: Vite/React, LW Charts 5, dark UI
- Package exports: `lena-view`, `./chart`, `./components`, `./styles.css`
- Draw rail + ~100-name catalog (many stubs)
- Tweet paste → time pin (snowflake, no X API)
- Indicators modal (opens on Add); legend hide/remove/period
- Price scale ⚙ Auto / Log / % / Invert
- CLI smokers + builder (`/run` on :5191)
- **No bot panel in the desk** (watchlist default)

## Gaps (ranked in TODO.md)

- Real `BarFeed` + example app (Rank 2)
- Common draw tools still stubby (Rank 2.3)
- Deep fib/patterns, replay, Pulse = later ranks

## Bots

| Bot | Script |
|-----|--------|
| smokerLogic | `bots/smoke-logic.mjs` |
| smokerUi | `bots/smoke-ui.mjs` |
| smokerTools | `bots/smoke-tools.mjs` |
| builder | `bots/builder.mjs` → `BUILD-NEXT.json` |
