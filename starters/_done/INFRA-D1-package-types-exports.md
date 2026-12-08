---
id: INFRA-D1-package-types-exports
sev: P0
burn_order: 10
rank: 2
phase: D1
group: infra
lane: 05-package.md
hours: 2-4
status: ready
---

# JOB
Stable package surface: emit `d.ts` from build, exports `lena-view` / `lena-view/chart` / styles — types not pointed at `src/`.

# WHAT THIS IS
Embed rail hardening after minimal example works.

# TOUCH
- `package.json` exports + `tsconfig` build:lib
- Exact versions (no `^`)

# DONE WHEN
- [ ] `build:lib` (or equal) emits declarations consumers can resolve
- [ ] Exports documented in README one block
- [ ] `npm run typecheck` green

# DIRECTION AFTER
`INFRA-D1-eval-golden`.

# BANS
- No silent version float
- No Origin publish
