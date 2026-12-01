# Lena View — top board

Read `AGENTS.md` + `HANDOFF.md` first. Work **P0 → P1 → P2**.  
Each line points at a lane file. Check boxes **in the lane file**, not only here.

## P0 — unblock builders

- [ ] `todos/00-NOW.md` — current NEXT slice (keep ≤5 open leaves)
- [ ] `todos/04-bots.md` — smokers/builder reliable without babysitting
- [ ] `todos/01-chart.md` — zoom / scale / series correctness

## P1 — product depth

- [ ] `todos/02-tools.md` — promote stubs → live draw tools
- [ ] `todos/03-indicators.md` — more oscillators + pane UX
- [ ] `todos/05-package.md` — publishable consumer experience

## P2 — feeds & polish

- [ ] `todos/06-data.md` — pluggable real OHLC feeds
- [ ] `todos/07-ux-polish.md` — chrome density, a11y, widescreen grids
- [ ] `todos/08-docs-eval.md` — examples, eval cases, release checklist

## Meta (always)

- [ ] After every session: update `todos/00-NOW.md` with the single next leaf
- [ ] `npm run bots:build` and commit `bots/BUILD-NEXT.json` when it changes meaning
- [ ] Do not invent parallel trackers — nest under `todos/`
