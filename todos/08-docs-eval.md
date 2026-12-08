# Docs & eval

## Docs

- [x] README install + import snippet
- [x] AGENTS.md / HANDOFF.md / TODO.md lanes
- [x] GIF or static dark screenshot in README (no light theme) — `public/screenshots/desk-dark.svg`
- [x] “Not affiliated” blurb stays above the fold in README

## Eval / regression

- [x] `bots/eval-golden.mjs` — logic-only golden: RSI + trend fixture assertions
- [x] Record failing evals into queue as `eval:*` findings — `evalGolden:eval:*` via queue-lib
- [x] Release checklist markdown: tsc · build · build:lib · smoke logic/tools · pack

## Nested

- [x] ADR folder `docs/adr/` for any engine decisions — `0001-lightweight-charts-engine.md`
- [x] Contributor note: exact versions, no Origin
