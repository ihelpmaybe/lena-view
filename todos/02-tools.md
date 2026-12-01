# Drawing tools

Owner paths: `src/components/LeftToolbar.tsx`, `src/chart/DrawingLayer.tsx`, `src/lib/drawings.ts`, `src/data/tvToolsCatalog.ts`, `src/data/tools.ts`

## Live (keep green)

- [x] Trend Line two-click
- [x] Catalog modal ~100 names with stub/live status
- [x] Tweet paste → vertical/time pin (snowflake, no X API)
- [x] Placing tool: chart pointer-events don’t steal pan while idle

## Promote stub → live (P1)

### Lines
- [ ] Ray
- [ ] Extended Line
- [ ] Horizontal Line
- [ ] Horizontal Ray
- [ ] Vertical Line
- [ ] Cross Line
- [ ] Parallel Channel

### Fib / measure
- [ ] Fib Retracement
- [ ] Fib Extension
- [ ] Date/Price Range
- [ ] Anchored VWAP (or explicit “indicator path” only)

### Shapes / text
- [ ] Rectangle
- [ ] Ellipse
- [ ] Path / Polyline
- [ ] Text note (no accidental trend-line on drag)
- [ ] Callout / Arrow marker

### Magnet / edit
- [ ] Magnet mode (OHLC snap)
- [ ] Select / move / delete drawing
- [ ] Undo / redo stack

## Nested backlog (leave for later agents)

- [ ] Drain `todos/02-tools-fib-patterns.md` (fib/gann/patterns/measure stubs one-by-one)
- [ ] Remaining catalog stubs stay `status: "stub"` in `tvToolsCatalog.ts` until promoted
- [ ] Per-tool smoke leaf in `smoke-tools.mjs` when promoted
- [ ] Kill leftover H-scroll in tool flyouts if it returns
