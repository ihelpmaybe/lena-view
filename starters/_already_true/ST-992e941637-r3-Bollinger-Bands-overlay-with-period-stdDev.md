---
id: ST-992e941637
sev: P3
rank: 3
lane: 08-indicators.md
hours: 1-4
source: todos/08-indicators.md
priority: defer-until-burn-order
phase: M0-deep
---

# JOB
Bollinger Bands overlay with period/stdDev

# DONE WHEN
- Observable ship in paths owned by `todos/08-indicators.md`
- `npm run typecheck` / relevant smoke green when code touched
- Catalog `wire` or honest already-true park

# TOUCH
- Prefer existing modules — no homemade chart engine
- In-house canvas renderer only for series; drawings stay SVG overlays

# BANS
- No external cloud charting / accounts / brokers
- No homemade chart engine
- No Cursor Origin / secrets in commits
- One starter per turn — move this file to `starters/_done/`


# PARK
already-true: bollinger() + rebuildSeries + period/stdDev in indicatorMeta

