# Smoker CLI (authoritative)

Desk UI does **not** run bots. These scripts are the trust path for burn/CI.

## Commands

```bash
npm run smoke:logic    # math + file surface (no browser)
npm run smoke:fixtures # fixtures/ohlc JSON + BarFeed fixture path
npm run smoke:http-recorded # fixtures/http recorded HTTP BarFeed replay
npm run smoke:indicator-worker # RSI/MACD worker bridge (main-thread fallback in Node)
npm run smoke:tools    # catalog + package surface + per-wire-tool leaves (`smoke-tool-leaves.mjs`)
npm run smoke:ui       # HTTP + optional Playwright (desk must be up for full UI)
npm run smoke:verify   # proves good → exit 0, fail fixture → non-zero
npm run eval:golden    # RSI/MACD fingerprints; failures → queue as evalGolden:eval:*
```

## Fail fixture (honesty self-test)

Any primary smoker exits **1** when:

```bash
set LENA_SMOKE_FIXTURE=fail-known
node bots/smoke-logic.mjs
```

`npm run smoke:verify` runs good + fail-known for logic and tools.

## Smoke server

```bash
npm run smoke:server   # :5191
```

- `POST /run` body `{ "bot": "smokerLogic" }` — fire-and-forget spawn
- `POST /run` body `{ "bot": "smokerTools", "wait": true }` — blocks until exit; returns `exitCode`
- `POST /run` body `{ "bot": "builder", "waitIdle": true }` — waits until **no** bot child is running, then spawns (parallel race gate)
- `GET /idle` — `{ "idle": true|false, "running": [...] }`
- `POST /wake/build-next` — if `BUILD-NEXT.json` gained items vs last server snap, writes `bots/WAKE` (one JSON line)
- While server runs, `fs.watch` on `BUILD-NEXT.json` uses the same gain detection (builder also writes WAKE on promote)

`bots/WAKE` is gitignored — AFK loops poll mtime or read the line after smoker rounds.

Queue writes are file-locked so parallel `/run` on different bots cannot corrupt `lastRun`.

## Queue archive (hygiene)

`done` findings whose `updated` is older than **3 days** (override `LENA_QUEUE_ARCHIVE_DAYS`) are removed from `bots/queue.json` on every locked write and appended to `bots/queue-archive/YYYY-MM-DD.json`.

Manual pass:

```bash
npm run bots:archive-queue
```

Open findings are never archived.

## High findings policy

Open items with severity **high** (or critical/p0) block smokers (per-bot) and **builder** (global) until:

1. Re-smoke **pass** marks them `done`, or
2. Explicit waiver via smoke-server `POST /kill` with non-empty `killNote`:

```json
{ "bot": "smokerUi", "check": "desk-http", "killNote": "desk offline — logic-only burn" }
```

Med/low open items do not require a kill note.

## Playwright

`smoke:ui` needs `LENA_URL` (default `http://127.0.0.1:5190/`) and optionally Chromium via `playwright install chromium`. Missing Chromium is **not** a silent pass — HTTP checks still run; open findings fail the CLI.