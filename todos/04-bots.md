# Bot fleet

Owner paths: `bots/*` only. **Never** mount bots in the chart desk UI.

## Done

- [x] Three smokers + builder as CLI scripts
- [x] `POST /run` on smoke-server spawns real scripts
- [x] `bots/BUILD-NEXT.json` promotion
- [x] Builder auto-close for RSI catalog source check
- [x] Playwright Chromium optional
- [x] **Removed BotFleet panel from the product app**
- [x] Removed stub files from the tree (CLI bots only)

## Next

- [x] `/run` wait-until-idle so parallel spawns don’t race — `waitIdle` on smoke-server
- [x] Fix race: smokerTools/builder `lastRun` sometimes stale after parallel `/run` — `runGen` + findings skip `lastRun` while running
- [x] Queue hygiene: archive `done` items older than N days into `bots/queue-archive/`
- [x] CI workflow: smoke:logic + smoke:tools + build on push

## Nested — agent autonomy

- [x] `bots/AGENT-LOOP.md` — cadence notes
- [x] Webhook/file watch: write `bots/WAKE` when BUILD-NEXT gains items (`wake-lib.mjs` + builder + smoke-server)
- [x] Never leave open high findings without either a code fix or an explicit KILL note (`queue-lib` policy + `/kill` + smoker/builder exit gates)
