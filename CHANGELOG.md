# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-12-26

### Added

- Session drawing tools: ray, extended, horizontal / horizontal ray, vertical, cross line, parallel channel, rectangle, ellipse, triangle, polyline / path, fib retracement / extension, measure (date/price range), text / note annotations, arrow markers
- Magnet mode (weak / strong OHLC snap) for drawing placement
- Core indicators: RSI, MACD, Stochastic (+ Stochastic RSI), VWAP (incl. anchored), volume pane with resize
- Compare-symbol % overlay series
- Optional session whitespace / session breaks
- BarFeed contract with fixture, synthetic, and optional HTTP JSON adapters (+ ETag / Cache-Control memory policy)
- Embed surface: `lena-view/chart`, `lena-view/data`, minimal Vite host under `examples/minimal/`
- Smokers: tools leaves, drawings helpers, fixtures, golden RSI/MACD eval, import-size budget, pack dry-run
- Renko, Kagi, Point and Figure, Line Break, Columns, and High-Low chart styles, plus Index to 100 price scaling
- Linear Regression channel, Aroon, click-to-anchor Anchored VWAP, and visible-range volume profiles
- Drawing-break alerts and a price-cross alert builder
- Object tree multi-select deletion, drawing duplication, and dedicated Forecast, Projection, Ghost Feed, Circle, directional arrow, Triangle Pattern, and fixed Gann Square tools
- Bars Pattern ghost candles during replay
- Persistent watchlist favorites, indicator template packs, and named layouts
- Custom intervals in minutes and seconds, expanded symbol details, local market movers, and local News, Calendar, and Ideas panels
- Market calendars for session breaks and session volume profiles
- Embedding examples without Storybook and a `chartOnly` mode for `LenaChart`
- Optional PulseChain/DEX candle adapter in `packages/pulsechain/`; the desk still starts offline
- Experimental offscreen canvas drawing layer with SVG fallback
- Dropping tweet links onto the timeline as independent items anchored to the drop time
- Tweet previews for dropped and pasted links, showing the author, post text, replies, quotes, and media descriptions

### Changed

- Replaced TradingView Lightweight Charts with the in-house HTML canvas renderer for price series, indicators, crosshairs, scrolling, and scaling; drawings and tweet markers remain SVG overlays by default. See `PROVENANCE.md`.
- Dark-first chrome tokens and denser widescreen tool layout
- Indicator calculations run in a worker, with synchronous fallback
- Comparison series align by timestamp
- Live updates come from the configured price feed instead of simulated ticks

### Fixed

- Default BTCUSD 1H fixture loading, feed error display, and retrying failed fixture loads
- Desktop and mobile chart layouts and separation between the chart legend and drawing hint
- Configured zoom limits, initial right offset, magnet crosshairs, crosshair markers, and price-line alert dragging
- Persistence of custom alert audio, CSV time-range filtering, and clipping of tweet markers
- Alerts are shown only for the selected symbol

### Removed

- Removed the `lightweight-charts` dependency from the root package and the minimal embedding example.

### Security

- Local-only defaults; no product telemetry; exact dependency versions in `package.json`

## [0.1.0] - 2026-12-08

### Added

- Initial public package skeleton (local desk + embed exports)
