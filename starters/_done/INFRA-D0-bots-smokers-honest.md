---
id: INFRA-D0-bots-smokers-honest
sev: P0
burn_order: 2
rank: 1
phase: D0
group: infra
lane: 04-bots.md
hours: 2-4
status: ready
---

# JOB
Bots/smokers are **CLI-trustworthy** — no desk stub that pretends green; delete or label lies.

# WHAT THIS IS
Rank 1 stop-shipping-lies. Burn runs must not rubber-stamp broken smokers.

# WHAT IT DOES
Audit `bots/` + smoke scripts; fix or explicitly fail; desk stubs that fake pass are removed or marked non-authoritative.

# TOUCH
- `todos/04-bots.md` owner paths
- `bots/` smokers / `smoke-*.mjs`

# DONE WHEN
- [ ] Primary smokers exit non-zero on known fail fixtures
- [ ] No silent “green” from empty stubs
- [ ] `npm run typecheck` / documented smoke command green when code good

# DIRECTION AFTER
`INFRA-D0-barfeed-contract`.

# BANS
- No bot fleet UI in the desk
- No cloud webhook theater
