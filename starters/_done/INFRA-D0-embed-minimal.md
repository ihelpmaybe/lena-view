---
id: INFRA-D0-embed-minimal
sev: P0
burn_order: 4
rank: 2
phase: D0
group: infra
lane: 05-package.md
hours: 2-4
status: done
completed: 2026-12-08
---

# JOB
`examples/minimal` (or equal) Vite app imports `lena-view` / `lena-view/chart` with **no desk chrome** — package is embeddable.

# WHAT THIS IS
Force multiplier for hosts (Sandbox, Next, Vite) — infrastructure, not a feature demo.

# WHAT IT DOES
Minimal host: dark page, `<LenaChart bars={…} />`, pinned deps, soft if optional CSS missing.

# TOUCH
- `examples/minimal/` (create or finish)
- Package exports (`lena-view`, `lena-view/chart`, styles)
- README one-liner how to embed

# DONE WHEN
- [x] `npm run` / documented script boots minimal host with candles
- [x] Exports documented; exact versions (no `^` float)
- [x] `npm run typecheck` green

# DIRECTION AFTER
`INFRA-D0-theme-tokens-dark` + widescreen density — ideal UI base.

# BANS
- No external charting embed as default
- Don't invent a second chart stack in the example