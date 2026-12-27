---
id: ST-a88dd83122
sev: P0
rank: 2
lane: 06-data.md
hours: 1-4
source: todos/06-data.md
priority: defer-until-burn-order
phase: M0-deep
---

# JOB
`BarFeed` interface: `{ symbol, interval, from?, to? } → Promise<Bar[]>`

# DONE WHEN
- Observable ship in paths owned by `todos/06-data.md`
- `npm run typecheck` / relevant smoke green when code touched

# TOUCH
- See `todos/06-data.md` for owner paths and neighboring leaves
- Rank order: finish lower `rank` starters before promoting higher ranks

# BANS
- No external cloud charting / accounts / brokers
- No homemade chart engine
- No Cursor Origin / secrets in commits
- One starter per turn — move this file to `starters/_done/`
