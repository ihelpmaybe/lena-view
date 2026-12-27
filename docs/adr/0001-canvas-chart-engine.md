# 0001 — Use an in-house canvas chart engine

- **Status:** Accepted
- **Date:** 2026-12-26

## Decision

Render chart series, indicators, scales, panes, and crosshair with Lena View's own HTML canvas renderer in `src/chart/canvasChart.ts`. Drawing tools and tweet markers use SVG overlays positioned by that renderer.

TradingView Lightweight Charts, the previous rendering dependency, was removed. It must not be reintroduced. See [PROVENANCE.md](../../PROVENANCE.md).
