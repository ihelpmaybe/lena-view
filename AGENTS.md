# Lena View — agent handoff

You are building **Lena View** (`lena-view`): a local TradingView-*like* chart desk
and importable React package. **No SaaS, no accounts, no brokers.**

## Start here (in order)

1. `TODO.md` — **Rank 1→7** (strict). Do not skip ranks.
2. `HANDOFF.md` — what works / how to run. `ROADMAP.md` — wide map only.
3. `todos/00-NOW.md` → one leaf.
4. `bots/AGENT-LOOP.md` — unattended loop (`todos/FOREVER.md` is a pointer).
5. Smoke → checkbox → commit → refill NOW from highest open rank.
6. `bots/BUILD-NEXT.json` overrides NOW but still must not break anti-goals.

## Hard rules

- Prefer wrapping existing libs (Lightweight Charts already in). Don’t invent a chart engine.
- Dark-first UI. No white flash. No IDE browser babysitting — verify with curl / tsc / bots.
- Exact dependency versions (no `^`). No silent auto-update SW.
- Drawing tools: time/price + logical coords; placing tools must not steal pan/zoom.
- Tweet pin: snowflake → time only. **No X API.**
- Bots are CLI / smoke-server only (`bots/`). **Never** put a bot fleet panel in the desk UI.
- `POST http://127.0.0.1:5191/run` must spawn real scripts — never fake status-only buttons.
- Git author: **ihelpmaybe** (`213148722+ihelpmaybe@users.noreply.github.com`) — not any local nickname.

## Done definition (per leaf)

- Code change in a named module (`src/chart/*`, `src/components/*`, `bots/*`, `examples/*`).
- Smoke relevant bot green (or finding closed with reason).
- Checkbox updated in the lane that owned the leaf.
- `00-NOW` still has work or was refilled from the roadmap.

## Out of scope

TradingView cloud, social, brokers, paid data, Origin hosting, Playwright-as-required
(Chromium optional). Declaring the project “finished.”
