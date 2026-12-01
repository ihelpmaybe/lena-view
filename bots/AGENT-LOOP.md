# Agent loop cadence (unattended)

Point any coding agent at this repo. It should **work for a long time** without a human.

## Order of work

1. Read `ROADMAP.md` (horizons) + `TODO.md` (board) + `todos/FOREVER.md`.
2. If `bots/BUILD-NEXT.json` has items → do `next: true`.
3. Else first unchecked leaf in `todos/00-NOW.md`.
4. Implement → `npm run smoke:logic` → `npm run smoke:tools` → (`smoke:ui` if UI) → `npm run bots:build`.
5. Check the box. Commit. Push if remote allows.
6. If `00-NOW` has fewer than 3 open leaves → **refill** from the lowest open lane under `TODO.md` (then deeper files like `02-tools-fib-patterns.md`).
7. Goto 2. **Do not stop** when a priority band looks green — climb `ROADMAP.md` horizons.

## Cadence

| State | Wake |
|-------|------|
| Open findings / failing smoke | 10–30s |
| Clean queue, NOW still has leaves | keep working same turn / short gap |
| Clean + NOW empty after refill attempt | long heartbeat **3–10 min**, then refill again |
| Human `stop` | halt; write nothing else |

## Never

- Mount bots in the desk UI
- Idle-exit because “enough for today”
- Use a local nickname as git author — use **ihelpmaybe** + GitHub noreply
