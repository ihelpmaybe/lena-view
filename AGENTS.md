# Lena View — agent handoff

You are building **Lena View** (`lena-view`): a local TradingView-*like* chart desk
and importable React package. **No SaaS, no accounts, no brokers.**

## Start here (in order)

1. Read `HANDOFF.md` (what works / what’s broken / how to run).
2. Read `TODO.md` (top board). Pick the first unchecked **P0**.
3. Open the matching file under `todos/` and execute **one** leaf item.
4. After each fix: `npm run smoke:logic` · `npm run smoke:tools` · in-page or `npm run smoke:ui`.
5. Run `npm run bots:build` → follow `bots/BUILD-NEXT.json` if it names work.
6. Check boxes in the `todos/*.md` files. Add new leaves under the right lane — **do not** leave work only in chat.

## Hard rules

- Prefer wrapping existing libs (Lightweight Charts already in). Don’t invent a chart engine.
- Dark-first UI. No white flash. No IDE browser babysitting — verify with curl / tsc / bots.
- Exact dependency versions (no `^`). No silent auto-update SW.
- Drawing tools: time/price + logical coords; placing tools must not steal pan/zoom.
- Tweet pin: snowflake → time only. **No X API.**
- Bots must spawn real scripts via `POST http://127.0.0.1:5191/run` — never fake refresh-only buttons.

## Done definition (per leaf)

- Code change in a named module (`src/chart/*`, `src/components/*`, `bots/*`).
- Smoke relevant bot green (or finding closed with reason in queue / BUILD-NEXT).
- Checkbox updated in the todo file that owned the leaf.

## Out of scope

TradingView cloud, social, brokers, paid data, Origin hosting, Playwright-as-required
(Chromium optional; in-page smoker is default UI path).
