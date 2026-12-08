---
id: INFRA-D0-widescreen-density
sev: P0
burn_order: 6
rank: 4
phase: D0
group: infra-ui
lane: 07-ux-polish.md
hours: 2-4
status: ready
---

# JOB
Ideal UI density: watchlist / bot cards / side rails use **CSS grid width** on wide screens — no tall empty single column.

# WHAT THIS IS
ui-real-estate for Lena desk chrome — base layout contract, not a new panel.

# WHAT IT DOES
`repeat(auto-fill, minmax(…, 1fr))` on peer card lists; compact faces (title + status + one line).

# TOUCH
- UX polish paths in `todos/07-ux-polish.md`
- Watchlist / bot card CSS only

# DONE WHEN
- [ ] Wide viewport shows multiple cards across
- [ ] Cropping right 40% doesn’t leave only empty chrome
- [ ] `npm run typecheck` green if TS touched

# DIRECTION AFTER
`INFRA-D1-p0-draw-tools` — Ray / H-line / Fib P0 set only.

# BANS
- No card-stack vanity padding
- Don’t ship compare/dual-pane here (needs BarFeed + Rank 4 multisymbol later)
