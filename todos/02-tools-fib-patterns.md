# Deep lane — Fib / Gann / Patterns / Measure stubs

Promote one stub → live per cycle. After live: set `status: "wire"` in `toolsCatalog.ts` + one smoke leaf.

**Progress 2026-12-08 (Rank5 patterns batch):** **ABCD**, **Cypher**, **Three Drives**, **Head and Shoulders** — fixed-click `polyline` overlays via `lena-pattern:*` text + `patternTools` labels; H&S dashed neckline; catalog `wire` for all four. Proof: `npm run typecheck` + `npm run smoke:tools` + `node src/lib/drawingsSmoke.mjs`.

**Progress 2026-12-08 (Rank5 Elliott / cycles):** **Elliott Impulse**, **Correction**, **Triangle**, **Double Combo**, **Triple Combo**, **Time Cycles** — same `patternTools` + `lena-pattern:*` polyline flow; Time Cycles repeats vertical lines from a two-click period; catalog `wire` for all six. Proof: `npm run typecheck` + `npm run smoke:tools` + `node src/lib/drawingsSmoke.mjs`.

**Progress 2026-12-08 (Rank5 fib extras + measure/shapes):** **Highlighter** (freehand drag → `highlight` path stroke), **Fib Wedge**, **Fib Spiral**, **Fib Speed Resistance Arcs** (`fibSpeedArcs`), **Sine Line**, **Cyclic Lines**, **Sector** — `drawings.ts` geometry + `DrawingLayer` overlays + catalog `wire`; highlighter pointer stroke in `LenaChart`. Proof: `npm run typecheck` + `npm run smoke:tools` + `npm run smoke:drawings`.

## Fib / Gann

- [x] Fib Circles
- [x] Fib Spiral
- [x] Fib Speed Resistance Arcs
- [x] Fib Wedge
- [x] Pitchfan
- [x] Fib Retracement (wired `fibRetrace`)
- [x] Fib Extension — three-click `fibExt`
- [x] Fib Channel
- [x] Andrews Pitchfork, Schiff Pitchfork, Modified Schiff, and Inside Pitchfork (all wired in `toolsCatalog.ts`)
- [x] Gann Box / Fan / Square (as separate leaves when catalog lists them)

## Patterns

- [x] XABCD Pattern
- [x] Cypher Pattern
- [x] ABCD Pattern
- [x] Three Drives
- [x] Head and Shoulders
- [x] Elliott Impulse (12345)
- [x] Elliott Correction (ABC)
- [x] Elliott Triangle (ABCDE)
- [x] Elliott Double Combo (WXY)
- [x] Elliott Triple Combo (WXYXZ)
- [x] Cyclic Lines
- [x] Time Cycles
- [x] Sine Line

## Measure

- [x] Sector
- [x] Fixed Range Volume Profile
- [x] Anchored Volume Profile
- [x] Anchored VWAP — indicator-only path (`attachVwapSeries` / docs/anchored-vwap.md)

## Shapes extras

- [x] Brush — wired freehand tool; shares the `highlight` drawing geometry and is stored and labeled separately from Highlighter
- [x] Highlighter

## Pitchfork (catalog)

- [x] Andrews Pitchfork (wired this pass)