---
id: ST-c368bb2695
sev: P0
rank: 1
lane: 04-bots.md
hours: 1-4
source: todos/04-bots.md
priority: defer-until-burn-order
phase: M0-deep
---

# JOB
Webhook/file watch: write `bots/WAKE` when BUILD-NEXT gains items

# DONE WHEN
- Observable ship in paths owned by `todos/04-bots.md`
- `npm run typecheck` / relevant smoke green when code touched

# TOUCH
- See `todos/04-bots.md` for owner paths and neighboring leaves
- Rank order: finish lower `rank` starters before promoting higher ranks

# BANS
- No external cloud charting / accounts / brokers
- No homemade chart engine
- No Cursor Origin / secrets in commits
- One starter per turn — move this file to `starters/_done/`

# SHIPPED 2026-12-08
- `bots/wake-lib.mjs` — gain detection + `bots/WAKE` one-line JSON
- `builder.mjs` promote → WAKE when new ids / higher count
- `smoke-server.mjs` `fs.watch` + `POST /wake/build-next`
- `bots/WAKE` gitignored · docs `SMOKE.md` + `AGENT-LOOP.md`