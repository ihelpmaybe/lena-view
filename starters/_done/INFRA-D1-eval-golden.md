---
id: INFRA-D1-eval-golden
sev: P0
burn_order: 11
rank: 3
phase: D1
group: infra
lane: 08-docs-eval.md
hours: 2-4
status: ready
---

# JOB
One **logic-only golden eval** script so loops don’t rot RSI/MACD or bar math unnoticed.

# WHAT THIS IS
D1 quality gate — not a full CI farm.

# TOUCH
- `bots/eval-golden.mjs` or `scripts/` equal
- Fixture bars under `fixtures/`

# DONE WHEN
- [ ] Script fails on deliberately broken golden
- [ ] Script passes on current core indicators or documented skip
- [ ] Named in README or AGENTS as the eval command

# DIRECTION AFTER
`INFRA-D1-soft-optional-boot`.

# BANS
- No paid SaaS eval
- Don’t block package boot on Pulse RPC
