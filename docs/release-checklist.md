# Release checklist

Use before cutting a version strangers install (`npm pack`, path install, git tag). Most merged leaves do **not** need this full pass — see [`HANDOFF.md`](../HANDOFF.md#versioning-semver).

## Before you run commands

- [ ] `package.json` `"version"` bumped for this release only
- [ ] `CHANGELOG.md` entry added ([Keep a Changelog](https://keepachangelog.com/))
- [ ] `HANDOFF.md` title line matches the new version

## Gate (order matters)

```bash
npm install
npm run typecheck
npm run build
npm run build:lib
npm run smoke:logic
npm run smoke:tools
npm pack
```

| Script | What it runs |
|--------|----------------|
| `typecheck` | `tsc --noEmit` |
| `build` | `tsc --noEmit` then `vite build` (desk) |
| `build:lib` | `tsc --noEmit` then `vite build --config vite.lib.config.ts` (package `dist/lib`) |
| `smoke:logic` | `node bots/smoke-logic.mjs` |
| `smoke:tools` | `node bots/smoke-tools.mjs` |
| `npm pack` | Tarball smoke; or `npm run pack:proof` for automated path-install proof |

## Optional (wider regression)

```bash
npm run smoke:ui
npm run eval:golden
```

`prepack` runs `build:lib` automatically when packing — still run the checklist intentionally so failures surface before you tag.