# Handoff — Lena View 0.2.0

**Next agent:** select work from `starters/open/` as described in `AGENTS.md`. Planning priorities: `TODO.md`. Active shortlist: `todos/00-NOW.md`.
Cadence: `bots/AGENT-LOOP.md`. Smoker override: `bots/BUILD-NEXT.json`.

## Run

```bash
npm install
npm run dev            # http://127.0.0.1:5190/
npm run smoke:server   # http://127.0.0.1:5191/  (CLI bots only)
```

## Shipped

- Desk: Vite/React, in-house canvas renderer, dark UI
- Package exports: `lena-view`, `./chart`, `./components`, `./styles.css`
- Draw rail + ~100-name catalog (many stubs)
- Tweet paste → time pin (snowflake, no X API)
- Indicators modal (opens on Add); legend hide/remove/period
- Price scale ⚙ Auto / Log / % / Invert
- CLI smokers + builder (`/run` on :5191)
- **No bot panel in the desk** (watchlist default)

- Data: `BarFeed` contract with fixture, synthetic, CSV, and optional HTTP adapters
- Embedding: `examples/minimal/` and the Storybook-free `examples/embedding/` gallery; `chartOnly` mode
- Common drawing tools, including trend lines, rays, horizontal lines, Fibonacci retracements, and shapes
- Bar replay and an optional PulseChain/DEX adapter in `packages/pulsechain/`

## Gaps (ranked in TODO.md)

- Some entries in the broader tools catalog remain stubs; check `src/data/toolsCatalog.ts`
- Remaining tasks are listed in `starters/open/` and `todos/00-NOW.md`

## Versioning (semver)

`package.json` → `"version"` is the only release number strangers see (`npm pack`, path installs, tags).

| Bump | When |
|------|------|
| **PATCH** (`0.1.0` → `0.1.1`) | Bug fixes, docs-only in package tree, internal refactors with **no** change to documented exports or public component props. |
| **MINOR** (`0.1.x` → `0.2.0`) | Backward-compatible features: new exports, new optional props, new subpaths. While **< 1.0.0**, treat breaking API changes as MINOR too and call them out in the changelog entry (semver allows pre-1.0 breakage). |
| **MAJOR** (`0.x.y` → `1.0.0` or `1.x` → `2.0.0`) | First stable `1.0.0`, or after `1.0.0` any breaking change to `exports`, TypeScript public types, or documented prop contracts. Peer dep floor bumps (e.g. React major) count as MAJOR when they force hosts to upgrade. |

**When to bump:** only when cutting a release consumers install — not on every merged leaf. Day-to-day desk work can stay at `0.1.0` until a publish/pack pass.

**Same release:** bump `version`, refresh this file’s title line, add a `CHANGELOG.md` section (Keep a Changelog — see `todos/05-package.md`), then follow [`docs/release-checklist.md`](./docs/release-checklist.md).

**Do not bump** for starters that only touch bots, docs outside the package contract, or AFK queue hygiene.

## Bots

| Bot | Script |
|-----|--------|
| smokerLogic | `bots/smoke-logic.mjs` |
| smokerUi | `bots/smoke-ui.mjs` |
| smokerTools | `bots/smoke-tools.mjs` |
| builder | `bots/builder.mjs` → `BUILD-NEXT.json` |
