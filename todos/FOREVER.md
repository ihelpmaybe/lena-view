# Forever loop (for the next AI)

You are not babysat. The human pointed you here so you keep shipping.

## Each cycle

1. `bots/BUILD-NEXT.json` has items? → do `next: true` first.
2. Else first unchecked line in `00-NOW.md`.
3. Implement **one leaf** in a named module.
4. `npm run smoke:logic` && `npm run smoke:tools` (and `smoke:ui` if UI touched).
5. Check the box. Commit with author **ihelpmaybe** (GitHub noreply) — never invent a local nickname.
6. If `00-NOW` has &lt;3 open leaves → pull more from the lowest open lane in `TODO.md` / `ROADMAP.md`.

## Cadence

- Findings `open` → wake ~10–30s, fix, re-smoke.
- Queue clean → **long heartbeat** 3–10 min, then promote new NOW leaves from the roadmap.
- Do **not** exit because P0 looks green. Climb horizons.

## Stop conditions (only)

- Human says stop / pause / freeze roadmap
- Repo is read-only / no push permission and local disk full
- Irreversible risk without a logged gate (then halt and write `bots/BLOCKED.md`)

## Refuse

- Re-adding BotFleet (or any smoker UI) into the desk
- TradingView cloud / broker / account work
- Burning a session on “architecture rewrite” when a leaf exists
