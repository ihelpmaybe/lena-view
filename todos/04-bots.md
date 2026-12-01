# Bot fleet

Owner paths: `bots/*`, `src/components/BotFleet.tsx`, `src/bots/inPageSmoke.ts`

## Done

- [x] Three smokers + builder cards
- [x] `POST /run` spawns real scripts (not refresh-only)
- [x] `bots/BUILD-NEXT.json` promotion
- [x] Builder auto-close for RSI catalog source check
- [x] Playwright Chromium optional; in-page default

## Next

- [ ] `npm run smoke:ui:inpage` script (or documented one-liner) that doesn’t require Chromium
- [ ] `/run` wait-until-idle endpoint so UI doesn’t race `already-running`
- [ ] Fix race: smokerTools/builder `lastRun` sometimes stale after parallel `/run`
- [ ] Queue hygiene: archive `done` items older than N days into `bots/queue-archive/`
- [ ] BotFleet widescreen grid (auto-fill cards) — match vault UI real-estate rule
- [ ] CI workflow: `smoke:logic` + `smoke:tools` + `build` on push

## Nested — agent autonomy

- [ ] `bots/AGENT-LOOP.md` — cadence: 10s when open findings, long heartbeat when clean
- [ ] Webhook/file watch: write `bots/WAKE` when BUILD-NEXT gains items
- [ ] Never leave open high findings without either a code fix or an explicit KILL note
