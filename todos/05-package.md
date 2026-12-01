# Package / importable API

Owner paths: `src/index.ts`, `vite.lib.config.ts`, `package.json` exports

## Done

- [x] Exports: `.` / `./chart` / `./components` / `./styles.css`
- [x] `build:lib` → `dist/lib`
- [x] MIT + NOTICE + TRADEMARKS

## Next

- [ ] `examples/minimal/` Vite app depending on `file:..` or workspace
- [ ] Publish dry-run: `npm pack` and install into example
- [ ] Stable public types entry (`dist/lib/*.d.ts`) instead of pointing types at `src/`
- [ ] Changelog `CHANGELOG.md` Keep-a-Changelog format
- [ ] Version bump policy (semver) documented in HANDOFF

## Nested

- [ ] Optional CSS tokens file for host theming
- [ ] Tree-shake check: chart-only import size budget
