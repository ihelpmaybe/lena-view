# 0001 — Use TradingView Lightweight Charts for rendering

- **Status:** Accepted
- **Date:** 2026-12-08
- **Context:** Lena View needs an embeddable candlestick and overlay engine for a local MIT desk and library consumers. Building a canvas chart kernel in-repo would duplicate years of edge-case work and block indicator/drawing features.

## Decision

Ship chart series, scales, and crosshair through **[TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/)** (Apache-2.0). Lena View owns data feeds, desk chrome, drawings, and indicator math in TypeScript; the library owns pixel rendering and time-scale interaction.

## Consequences

- **Positive:** Small bundle, battle-tested panes and series APIs, dark-theme layout hooks, no broker or cloud dependency.
- **Negative:** Feature gaps vs. a full commercial terminal (e.g. some exotic series types) must be documented or deferred; upgrades follow Lightweight Charts semver, pinned in `package.json`.
- **Compliance:** Product copy and `NOTICE` state we are **not** affiliated with TradingView, Inc. Trademark rules live in `TRADEMARKS.md`.

## Alternatives considered

| Option | Why not |
|--------|---------|
| Homemade WebGL/canvas engine | High maintenance, regresses on every browser; violates project bans |
| Full TradingView Charting Library (commercial) | License and SaaS coupling; out of scope for local-only MIT desk |
| Recharts / generic chart libs | Poor fit for trading time scales, candlesticks, and multi-pane overlays |