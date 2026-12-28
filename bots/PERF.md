# Performance notes (maintainer)

Synthetic bars only — no network, no SaaS. TradingView Lightweight Charts was removed on December 26, 2026; current rendering uses the in-house canvas renderer. Lena adds React chrome, indicator calculations in a worker, and an SVG drawing overlay.

## Scroll FPS baseline (desk)

Measured December 26, 2026 with the in-house canvas renderer in headless Microsoft Edge. The chart was 1200×700 CSS pixels at device pixel ratio 1, with candles and volume and no additional indicators. Other development work was running concurrently, so treat these as approximate.

| Bars loaded | Load to first frames | All bars visible (`fitContent`) | Recent 500 bars visible |
|-------------|-------------|----------------------------|-------------------------|
| 10k | 92 ms | 70.3 FPS | 75.0 FPS |
| 50k | 60 ms | 27.4 FPS | 75.0 FPS |
| 100k | 170 ms | 10.8 FPS | 75.0 FPS |

Panning a recent window stays smooth at all three sizes. Showing all 100,000 bars at once is substantially slower because the renderer draws every visible bar.

**How to reproduce**

```bash
node bots/bench-canvas.mjs
```

The script starts its own development server, creates synthetic candles and volume, and measures 30 panning frames for each view. It uses Playwright Chromium or an installed Edge or Chrome browser.

## Overlay decimation (zoomed out)

When visible span ≥ ~3 bars/px, `decimateDrawingsForViewport` (wired in `LenaChart`) hides off-screen drawings and drops heavy fib/pitchfork SVG when ≥ ~12 bars/px. Hit-test still scans the full drawing list.

## Drawing pick at scale

Above **200** objects, `pickDrawingAt` uses a screen-space grid (`drawingSpatialIndex.ts`) before per-shape hit tests.

## Memory on symbol change

`disposeSeriesBundle` runs when the feed clears or `rebuildSeries` swaps symbol data so chart series handles are removed — no orphan main/vol/indicator series after symbol change.

## Rendering and calculation optimizations

- Indicator calculations run in a worker through `src/lib/indicatorPrecompute.ts`, with a synchronous fallback when the worker is unavailable or fails.
- Changing only the chart style calls `restyleMainSeries`, which replaces the main series and keeps volume, indicator, and comparison series.
- Canvas layout measurements are cached until the chart is invalidated or a new frame begins.