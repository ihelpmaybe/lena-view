---
id: INFRA-D0-a11y-chrome
sev: P0
burn_order: 7
rank: 4
phase: D0
group: infra-ui
lane: 07-ux-polish.md
hours: 2-4
status: ready
---

# JOB
Ideal UI chrome: Esc closes modals/search, focus rings visible on dark, respect `prefers-reduced-motion`.

# WHAT THIS IS
Base accessibility/UX contract before more tools.

# TOUCH
- `todos/07-ux-polish.md` keyboard / focus / motion leaves
- Modal + symbol search handlers + CSS

# DONE WHEN
- [ ] Esc closes at least symbol search + one modal
- [ ] Focus ring visible on dark controls
- [ ] Reduced-motion path does not break chart boot
- [ ] `npm run typecheck` green if TS touched

# DIRECTION AFTER
`INFRA-D1-p0-draw-tools`.

# BANS
- No light theme
- Don’t invent a design-system package
