# Contributing

1. Read `TODO.md` ranks — pick from the highest open rank.
2. One leaf per PR when possible.
3. Dark UI only; no white flash.
4. Never add a bot fleet panel to the desk UI.
5. Git author should be your GitHub identity (this repo uses `ihelpmaybe` for maintainer commits).

## Dependencies (exact versions)

- Pin **exact** versions in `package.json` — no `^` or `~` ranges.
- Commit `package-lock.json`. Dependency bumps are intentional PRs with a reviewed lockfile diff.
- Match versions already on disk when adding a package; do not float majors without calling it out in the PR.

## Git and hosting

- Use GitHub (or local path installs) for this repo. Do **not** publish or sync copies to Cursor Origin (`origin.cursor.com`).
- Never commit secrets, seeds, real `.env` files, or private keys.

## Before you open a PR

```bash
npm run typecheck
npm run smoke:logic
npm run smoke:tools
npm run build
```

Touching package exports or `dist/lib`? Also run `npm run build:lib`.

## Releases

- Semver and when to bump `version`: [`HANDOFF.md`](./HANDOFF.md#versioning-semver). Most PRs should **not** bump the version.
- Full pre-tag gate: [`docs/release-checklist.md`](./docs/release-checklist.md).

Coding agents: follow `AGENTS.md` + `bots/AGENT-LOOP.md`.
