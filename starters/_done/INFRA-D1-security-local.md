---
id: INFRA-D1-security-local
sev: P0
burn_order: 13
rank: 6
phase: D1
group: infra
lane: 13-release-hardening.md
hours: 1-2
status: ready
---

# JOB
`SECURITY.md` (or equal): local-only, no telemetry, no cloud push — limitations explicit.

# DONE WHEN
- [ ] SECURITY.md exists with local-only / no-telemetry / no-broker claims
- [ ] Matches product reality (no secret cloud path)
- [ ] Linked from README

# DIRECTION AFTER
`INFRA-D1-ci-smoke-pin`.

# BANS
- No fake compliance theater
