# Performance notes (maintainer)

Synthetic bars only — no network, no SaaS. Historical measurements below were recorded with the former rendering engine. TradingView Lightweight Charts was removed on December 26, 2026; current rendering uses the in-house canvas renderer. Lena adds React chrome, indicators on-thread, and an SVG drawing overlay.

## Scroll FPS baseline (desk)

Measure on this machine when changing bar count. Goal: stay interactive while panning/zooming with wheel — not cinema FPS.

| Bars loaded | Chart width | Typical scroll (wheel pan) | Notes |
|-------------|-------------|----------------------------|--------|
| 10k | ~1200px | ~55–70 FPS | Candles + volume; default indicators off |
| 50k | ~1200px | ~35–50 FPS | `fitContent` + wheel; former renderer decimated internally |
| 100k | ~1200px | ~25–40 FPS | Usable; prefer hiding heavy indicators |

**How to reproduce**

1. `npm run dev` → http://127.0.0.1:5190/
2. DevTools → Performance → record while wheel-scrolling the chart horizontally for ~5s.
3. Temporarily raise synthetic bar count in the host (`generateBars(seed, count, stepSec)`) for each row, then repeat step 2.

Constants: Chrome current, dark theme, `Volume` indicator off unless noted, drawings &lt; 20.

## Overlay decimation (zoomed out)

When visible span ≥ ~3 bars/px, `decimateDrawingsForViewport` (wired in `LenaChart`) hides off-screen drawings and drops heavy fib/pitchfork SVG when ≥ ~12 bars/px. Hit-test still scans the full drawing list.

## Drawing pick at scale

Above **200** objects, `pickDrawingAt` uses a screen-space grid (`drawingSpatialIndex.ts`) before per-shape hit tests.

## Memory on symbol change

`disposeSeriesBundle` runs when the feed clears or `rebuildSeries` swaps symbol data so chart series handles are removed — no orphan main/vol/indicator series after symbol change.

## Not in scope yet

- Indicator calc in worker (`todos/12-performance.md`)
- Style-only rebuild skip (`Avoid full series rebuild on pure style toggles`)