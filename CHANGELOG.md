# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Session drawing tools: ray, extended, horizontal / horizontal ray, vertical, cross line, parallel channel, rectangle, ellipse, triangle, polyline / path, fib retracement / extension, measure (date/price range), text / note annotations, arrow markers
- Magnet mode (weak / strong OHLC snap) for drawing placement
- Core indicators: RSI, MACD, Stochastic (+ Stochastic RSI), VWAP (incl. anchored), volume pane with resize
- Compare-symbol % overlay series
- Optional session whitespace / session breaks
- BarFeed contract with fixture, synthetic, and optional HTTP JSON adapters (+ ETag / Cache-Control memory policy)
- Embed surface: `lena-view/chart`, `lena-view/data`, minimal Vite host under `examples/minimal/`
- Smokers: tools leaves, drawings helpers, fixtures, golden RSI/MACD eval, import-size budget, pack dry-run

### Changed

- Dark-first chrome tokens and denser widescreen tool layout

### Security

- Local-only defaults; no product telemetry; exact dependency versions in `package.json`

## [0.1.0] - 2026-12-08

### Added

- Initial public package skeleton around Lightweight Charts 5.x (local desk + embed exports)
