---
id: INFRA-D0-theme-tokens-dark
sev: P0
burn_order: 5
rank: 2
phase: D0
group: infra-ui
lane: 07-ux-polish.md
hours: 2-4
status: ready
---

# JOB
Dark-first **theme tokens** for Lena (bg/ink/line/accent) — hosts and Sandbox can map without one-off CSS spam.

# WHAT THIS IS
Ideal UI base layer — shared look with desk later; zero white flash.

# WHAT IT DOES
Document or ship CSS vars / tokens file; loading screen + pane black; Canvas chart theme dark.

# TOUCH
- `src/styles/` / package `styles.css` / optional tokens export
- Minimal host + main desk chrome if present

# DONE WHEN
- [ ] Tokens (or documented vars) exist for host theming
- [ ] No white flash on first paint of chart host
- [ ] `npm run typecheck` green if TS touched

# DIRECTION AFTER
`INFRA-D0-widescreen-density`.

# BANS
- No light-theme default
- Don’t redesign Sandbox PulseHome
