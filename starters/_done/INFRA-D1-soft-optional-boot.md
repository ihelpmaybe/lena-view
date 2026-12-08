---
id: INFRA-D1-soft-optional-boot
sev: P0
burn_order: 12
rank: 7
phase: D1
group: infra
lane: 14-pulse-optional.md
hours: 1-3
status: ready
---

# JOB
Lena/desk boot **never requires chain/Pulse RPC** — Pulse adapters stay optional with honest badges.

# WHAT THIS IS
G1 soft-optional — protects embed hosts and Sandbox boot.

# TOUCH
- README badge + boot path
- Any Pulse adapter behind optional import

# DONE WHEN
- [ ] Cold boot with no RPC still shows chart (fixture/demo)
- [ ] README states optional Pulse clearly
- [ ] `npm run typecheck` green

# DIRECTION AFTER
`INFRA-D1-security-local` then CI/smoke pin — then **STOP** (D1 exit).

# BANS
- No hard dependency on Pulse DEX for library import
