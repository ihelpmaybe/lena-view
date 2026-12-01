# Bot fleet

Owner paths: `bots/*` only. **Never** mount bots in the chart desk UI.

## Done

- [x] Three smokers + builder as CLI scripts
- [x] `POST /run` on smoke-server spawns real scripts
- [x] `bots/BUILD-NEXT.json` promotion
- [x] Builder auto-close for RSI catalog source check
- [x] Playwright Chromium optional
- [x] **Removed BotFleet panel from the product app**

## Next

- [ ] Delete leftover stub `src/components/BotFleet.tsx` from the tree
- [ ] `/run` wait-until-idle so parallel spawns don’t race
- [ ] Fix race: smokerTools/builder `lastRun` sometimes stale after parallel `/run`
- [ ] Queue hygiene: archive `done` items older than N days into `bots/queue-archive/`
- [ ] CI workflow: `smoke:logic` + `smoke:tools` + `build` on push

## Nested — agent autonomy

- [x] `bots/AGENT-LOOP.md` — cadence notes
- [ ] Webhook/file watch: write `bots/WAKE` when BUILD-NEXT gains items
- [ ] Never leave open high findings without either a code fix or an explicit KILL note
