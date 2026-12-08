# Performance

- [x] Benchmark: 10k / 50k / 100k bars scroll FPS note in `bots/PERF.md`
- [x] Decimate overlays when zoomed out
- [x] Drawing hit-test spatial index if &gt;200 objects
- [x] Indicator calc in worker (RSI/MACD first)
- [x] Avoid full series rebuild on pure style toggles — `patchMainSeriesStyle` (same family) else `restyleMainSeries`
- [x] Memory: dispose series on symbol change (no leaks)
