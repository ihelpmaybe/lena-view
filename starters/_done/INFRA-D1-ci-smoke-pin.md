---
id: INFRA-D1-ci-smoke-pin
sev: P0
burn_order: 14
rank: 6
phase: D1
group: infra
lane: 13-release-hardening.md
hours: 2-4
status: ready
---

# JOB
CI (or documented local gate): `tsc` + smoke logic/tools + exact pinned deps — no silent float.

# DONE WHEN
- [ ] Workflow or script runs typecheck + at least one smoke
- [ ] `package.json` versions exact (no `^`/`~` on chart-critical deps)
- [ ] Failures block merge or are documented as local-required

# DIRECTION AFTER
**D1 EXIT / STOP** — do not open Rank 5 pattern/profile/replay farm this usage window.

# BANS
- No `skipWaiting` / silent SW
- No Origin
