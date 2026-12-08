# Lena View — work report (cursor)

## Done

- **2026-12-08 — ST-ec43f4efba Indicator calc in worker (RSI/MACD):** `indicatorCalc.worker.ts` + `indicatorCalcBridge.ts` (worker with main-thread fallback); `precomputeWorkerIndicators` before `rebuildSeries` in `LenaChart`. Proof: `npm run typecheck` exit 0; `npm run smoke:indicator-worker` → OK. Starter → `starters/_done/`. Residual: other indicators still main-thread.

- **2026-12-08 — ST-939ef284c1 Fixture recorded HTTP BarFeed:** `fixtures/http/BTCUSD-1H.json`; `recordedHttpFeedCore.ts` + Node `recordedHttpFeed.ts`; `smoke:http-recorded`. Proof: `npm run typecheck` exit 0; `npm run smoke:http-recorded` → OK. Starter → `starters/_done/`.

- **2026-12-08 — ST-bc8c04f3a2 Rectangle:** Two-click `rect` bounding box — `TWO_CLICK_SHAPE_KINDS` + `DrawingLayer` fill/stroke + hit-test box; catalog **Rectangle** `wire`. Proof: `npm run typecheck` exit 0; `npm run smoke:tools` → 188 pass; `npm run smoke:drawings` → OK. Starter → `starters/_done/`.

- **2026-12-08 — ST-9682773533 Cross Line:** One-click `crossLine` — full-span horz+vert through anchor; `ONE_CLICK_DRAW_KINDS` + `toolToKind`; catalog **Cross Line** → `wire`. Proof: `npm run typecheck` exit 0; `npm run smoke:tools` → 188 pass; `npm run smoke:drawings` → OK. Starter → `starters/_done/`.

- **2026-12-08 — ST-a998d9d8c7 Parallel Channel:** Three-click `parallel` — trend A→B then width C via `parallelChannelOffset`; channel fill + parallel rails in `DrawingLayer`; `THREE_CLICK_DRAW_KINDS`. Proof: `npm run typecheck` exit 0; `npm run smoke:tools` → 188 pass; `npm run smoke:drawings` → OK. Starter → `starters/_done/`.

- **2026-12-08 — ST-ab8a37c167 Magnet mode (OHLC snap):** `coords.ts` — `magnetSnapScreen`, `chartPointForPlacement`, `nearestBarByTime` / `nearestOhlcPrice`; weak = proximity snap, strong = bar column + nearest O/H/L/C; `LenaChart` wires placement + draft preview to `props.magnet` (left toolbar cycle off/weak/strong). Proof: `npm run typecheck` exit 0; `node src/chart/coordsMagnetSmoke.mjs` → OK; `smoke:drawings` OK; `smoke:tools` → 186 pass. Starter → `starters/_done/`.

- **2026-12-08 — ST-df7871b14f Date/Price Range:** `measure` two-click box — `measureRangeStats` (bars, duration, price Δ, %) from chart anchors; `MeasureRangeNode` in `DrawingLayer`; live draft via `chartA`/`chartB`. Proof: `npm run typecheck` exit 0; `npm run smoke:tools` → 182 pass; `npm run smoke:drawings` → OK. Starter → `starters/_done/`.

- **2026-12-08 — ST-3e7cfd3bf4 Fib Extension:** Trend-based `fibExt` — three-click place (trend A→B, retracement C); `FIB_EXTENSION_LEVELS` + `fibExtensionPrice`; `DrawingLayer` + `LenaChart` placement/draft; catalog **Trend-Based Fib Extension** → `wire`. Proof: `npm run typecheck` exit 0; `npm run eval:golden` → PASS; `node src/lib/drawingsSmoke.mjs` → OK; `smoke:tools` 182 pass. Starter → `starters/_done/`.

- **2026-12-08 — ST-5d5db9b02c Streaming ticks → bars:** `src/feeds/tickBucket.ts` — `createTickBarBucket`, `bucketTicksIntoBars`, `alignBarOpenTime`; exported from `src/feeds/index.ts`. Proof: `npm run typecheck` exit 0; `node --experimental-strip-types src/feeds/tickBucketSmoke.mjs` → `tickBucketSmoke: OK`. Starter → `starters/_done/`.

- **2026-12-08 — ST-f059f19f79 Select/move/delete drawing:** `pickDrawingAt`, `offsetDrawing`, `isPickDrawTool` in `drawings.ts`; `LenaChart` cursor click-select + drag-move + eraser click-delete; `replaceDrawings` + `DrawingLayer` `onStartMove`. Proof: `typecheck` exit 0 · `smoke:drawings` OK · `smoke:tools` 178 pass. Starter → `starters/_done/`.

- **2026-12-08 — ST-5514aff81d semver bump policy:** `HANDOFF.md` § Versioning (semver) — PATCH/MINOR/MAJOR table, pre-1.0 breakage note, release checklist (version + title + CHANGELOG + `build:lib` / `npm pack`); pointer in `CONTRIBUTING.md`. `todos/05-package.md` leaf checked. No `package.json` bump (docs-only). Starter → `starters/_done/`.

- **2026-12-08 — ST-26fcbaf276 tree-shake / import size:** `lena-view/data` subpath; `npm run measure:import-size` (chart 16.53 kB vs root 37.72 kB gzip, 2.28×); `docs/import-size-budget.md`; minimal uses `lena-view/data`. Proof: `typecheck` + `measure:import-size` OK. Starter → `starters/_done/`.

- **2026-12-08 — ST-e358fce22a Session breaks optional:** `sessionBreaks.ts` maps bar times (off = even spacing; on = feed gaps + intraday overnight heuristic). `rebuildSeries` + `LenaChart` display bars; ⚙ **Session breaks** toggle in `scalePrefs.sessionBreaks` (per-symbol). Proof: `npm run typecheck` exit 0; `node src/chart/sessionBreaksSmoke.mjs` → OK. Starter → `starters/_done/`. Residual: no exchange calendar — not real market hours.

- **2026-12-08 — ST-400541dca4 open high findings policy:** `queue-lib` blocking-high helpers + `killFinding` / `POST /kill`; smokers (per-bot) + builder (global) exit gates; `SMOKE.md` + `verify-smokers` in-memory policy test. Proof: `npm run smoke:verify` exit 0; `npm run bots:build` exit 1 with explicit policy message for open highs. Starter → `starters/_done/`.

- **2026-12-08 — ST-19b87a3170 Anchored VWAP (indicator path):** `vwap` / `anchoredVwap` in `src/lib/indicators.ts`; `attachVwapSeries.ts` wired from `rebuildSeries`. Catalog **Anchored VWAP** → `map`; runbook `docs/anchored-vwap.md`; **Indicators → Volume → Anchored VWAP** (+ session VWAP). Proof: `npm run typecheck` exit 0; `npm run eval:golden` → PASS. Starter → `starters/_done/`.

- **2026-12-08 — ST-74595fcdb7 Vertical Line:** One-click `vert` in `ONE_CLICK_DRAW_KINDS`; placement via `vertSecondAnchor` in `LenaChart`; full-height SVG + pick strip in `DrawingLayer`; catalog `status: "wire"`; `j` hotkey in `App.tsx`. Proof: `npm run typecheck` exit 0; `npm run smoke:tools` → 32 pass; `npm run smoke:drawings` → OK. Starter → `starters/_done/`.

- **2026-12-08 — ST-5d2c09390f Heikin/hollow/line/area styles:** `chartStyleSeries.ts` centralizes HA transform, hollow body (theme bg + bordered up wicks), line/area/candle routing; `rebuildSeries` + `LenaChart` live/OHLC use `prepareMainBars` / `usesClosePointUpdate`; raw feed in `useSeriesBars` (no double HA). Proof: `npm run typecheck` exit 0; `node src/chart/chartStyleSmoke.mjs` exit 0. Residual: renko/kagi/pnf/linebreak candle fallback; columns/highLow area-on-close.

- **2026-12-08 — ST-6f83d06a9b volume pane resize:** Dedicated LW Charts volume pane (`addPane` + pane index 1); `layout.panes.enableResize` for separator drag; ~22% default height; per-symbol ratio in localStorage (`src/chart/volumePane.ts`). Proof: `npm run typecheck` exit 0.

- **2026-12-08 — ST-23d33dc9 compare series:** Documented compare overlay path (`docs/compare-series.md`). Extracted `comparePercentLineData` / `alignCompareBarsToMain`; desk `useCompareBars` loads legs via `createDefaultBarFeed` (fixture + synthetic). `npm run smoke:compare` → `compareSeriesSmoke: OK`. `npm run typecheck` exit 0.

- **2026-12-08 — INFRA-D0-embed-minimal:** Added `examples/minimal/` Vite host (dark-first, `lena-view/chart` + `generateBars`, `file:../..` dep). Root scripts `typecheck`, `dev:minimal`, `install:minimal`. README embed one-liner + minimal run path. Proof: `npm run typecheck` exit 0; `npm run build:lib` exit 0; `curl.exe http://127.0.0.1:5192/` → 200, title "Lena View — minimal embed".

## Next

- `INFRA-D0-theme-tokens-dark` — theme tokens + widescreen density base.

## Leftovers

- Minimal host still uses in-chart chrome (`PriceScaleDock`, `TimeRangeBar`) — desk toolbars/sidebars omitted only; peel chart-only mode is a later starter if needed.
- First-time clone: run `npm run install:minimal` before `dev:minimal`.