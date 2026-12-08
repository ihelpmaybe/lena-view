# npm pack dry-run and install proof

No registry publish — local proof that the tarball ships the right files and installs cleanly.

## Run

```bash
npm run pack:proof
```

Runs `scripts/pack-install-proof.mjs`, which:

1. Ensures `dist/lib` exists (`build:lib` if needed; same as `prepack`).
2. `npm pack --dry-run` — fails if `dist/lib/index.js`, types, `LICENSE`, or `package.json` are not listed.
3. `npm pack` into gitignored `.pack-proof/` → `lena-view-<version>.tgz`.
4. Creates a temp directory, `npm install` with `"lena-view": "file:./lena-view-<version>.tgz"` plus pinned peers (`react`, `react-dom`, `lightweight-charts` exact versions from root `package.json`).
5. Imports `lena-view/chart` and `lena-view/data` from the installed tree.

## Local example (not tarball)

`examples/minimal/` depends on `file:../..` for day-to-day dev:

```bash
npm run install:minimal
npm run dev:minimal
```

## Before a real publish (manual)

- Bump semver in `package.json` per `HANDOFF.md`.
- Run `npm run typecheck`, `npm run pack:proof`, and `npm run measure:import-size`.
- Publish only from a maintainer machine; this repo does not CI-publish to npm.