---
id: INFRA-D1-p0-draw-tools
sev: P0
burn_order: 8
rank: 2
phase: D1
group: infra
lane: 02-tools.md
hours: 3-6
status: ready
---

# JOB
Ship the **P0 draw set only**: Ray, Extended Line, Horizontal Line, Horizontal Ray, Fib Retracement — live and honest.

# WHAT THIS IS
D1 force multiplier after chart + BarFeed + embed rails exist.

# WHAT IT DOES
Those five tools work on the chart with dispose/hit-test good enough for daily use — not the Fib-pattern long tail.

# TOUCH
- `todos/02-tools.md` P0 leaves only
- Drawing store / tools under `src/`

# DONE WHEN
- [ ] All five tools drawable + persist or documented session scope
- [ ] `npm run typecheck` + tools smoke green when present
- [ ] Pattern catalog (Cypher/Gann/…) still deferred

# DIRECTION AFTER
`INFRA-D1-indicators-core` — RSI/MACD/Stoch pack.

# BANS
- No Rank 5 pattern flood in this ticket
- No cloud sync for drawings
