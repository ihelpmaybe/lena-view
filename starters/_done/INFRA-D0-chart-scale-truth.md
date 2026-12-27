---
id: INFRA-D0-chart-scale-truth
sev: P0
burn_order: 1
rank: 1
phase: D0
group: infra
lane: 01-chart.md
hours: 2-4
status: done
---

# JOB
Chart zoom / scale / series behavior is **true** — no lying candles, broken scales, or ghost series before more tools ship.

# WHAT THIS IS
Lena base layer honesty (Rank 1). Everything else hangs on a trustworthy chart.

# WHAT IT DOES
Lock zoom/scale/series leaves under `todos/01-chart.md` green: pan/zoom stable, price scale sane, series dispose clean on symbol change.

# TOUCH
- `src/chart/` (LenaChart + scale/series helpers)
- Smokes tied to chart truth if present

# DONE WHEN
- [x] Zoom/scale leaves that were open for Rank 1.2 are green or named residual
- [x] `npx tsc --noEmit` green
- [x] One-sentence observable proof

# DIRECTION AFTER
`INFRA-D0-barfeed-contract` — real data pipe.

# BANS
- No new draw-tool catalog in this ticket
- No external charting SaaS; use the in-house canvas renderer
## Residual (honest)
- Compare series path documented smoke still open (todos/01-chart.md)
- Heikin/hollow/line/area parity + volume resize + session breaks deferred to ST farm
