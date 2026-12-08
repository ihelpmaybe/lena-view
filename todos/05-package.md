# Package / importable API

Owner paths: `src/index.ts`, `vite.lib.config.ts`, `package.json` exports

## Done

- [x] Exports: `.` / `./chart` / `./components` / `./styles.css`
- [x] `build:lib` → `dist/lib`
- [x] MIT + NOTICE + TRADEMARKS

## Next

- [x] `examples/minimal/` Vite app depending on `file:..` or workspace
- [x] Publish dry-run: `npm pack` and install into example (`npm run pack:proof`, `docs/pack-publish-dry-run.md`)
- [x] Stable public types entry (`dist/lib/*.d.ts`) — vite-plugin-dts
- [x] Changelog `CHANGELOG.md` Keep-a-Changelog format
- [x] Version bump policy (semver) documented in HANDOFF

## Nested

- [x] Optional CSS tokens file for host theming (`lena-tokens.css` · `lena-view/tokens.css` export)
- [x] Tree-shake check: chart-only import size budget (`npm run measure:import-size`, `docs/import-size-budget.md`)
