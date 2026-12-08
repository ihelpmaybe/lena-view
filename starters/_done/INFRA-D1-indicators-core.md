---
id: INFRA-D1-indicators-core
sev: P0
burn_order: 9
rank: 3
phase: D1
group: infra
lane: 03-indicators.md
hours: 3-6
status: done
---

# JOB
Core studies people actually use: **RSI + MACD + Stoch** with settings — not the full indicator zoo.

# WHAT THIS IS
D1 after P0 draws — daily-driver studies on the BarFeed.

# WHAT IT DOES
Add/configure/remove those three; values match a golden smoke within tolerance.

# TOUCH
- `todos/03-indicators.md` owner paths
- Optional worker calc later (perf is Rank 6 — don’t block)

# DONE WHEN
- [x] RSI/MACD/Stoch runnable on fixture bars
- [x] Settings change visible on chart
- [x] `npm run typecheck` green

# DIRECTION AFTER
Eval golden + then optional Pulse BarFeed adapters — never block package boot on chain.

# BANS
- No 40-indicator dump
- Indicator worker is optional follow-on, not this ticket’s scope creep