# Drawing tools

Owner paths: `src/components/LeftToolbar.tsx`, `src/chart/DrawingLayer.tsx`, `src/lib/drawings.ts`, `src/data/toolsCatalog.ts`, `src/data/tools.ts`

## Live (keep green)

- [x] Trend Line two-click
- [x] Catalog modal ~100 names with stub/live status
- [x] Tweet paste → vertical/time pin (snowflake, no X API)
- [x] Placing tool: chart pointer-events don’t steal pan while idle

## P0 set (Rank 2.3 — do these before deep catalog)

- [x] Ray
- [x] Extended Line
- [x] Horizontal Line
- [x] Horizontal Ray
- [x] Fib Retracement

Session: drawings live in desk React state until page reload (`src/lib/drawings.ts` · `DRAWING_SESSION_NOTE`).

## Promote stub → live (Rank 4.3 — after P0 set)

### Lines
- [x] Vertical Line
- [x] Cross Line
- [x] Parallel Channel

### Fib / measure
- [x] Fib Extension
- [x] Date/Price Range
- [x] Anchored VWAP (indicator path — `docs/anchored-vwap.md`, `attachVwapSeries.ts`)

### Shapes / text
- [x] Rectangle
- [x] Ellipse
- [x] Path / Polyline
- [x] Text note (no accidental trend-line on drag)
- [x] Callout / Arrow marker

### Magnet / edit
- [x] Magnet mode (OHLC snap)
- [x] Select / move / delete drawing
- [x] Undo / redo stack

## Nested backlog (leave for later agents)

- [x] Drain `todos/02-tools-fib-patterns.md` fib/gann core (Channel/Pitchfork/Circles/Pitchfan); patterns continue as Rank5 STs
- [x] Remaining catalog stubs stay `status: "stub"` in `toolsCatalog.ts` until promoted
- [x] Per-tool smoke leaf in `smoke-tools.mjs` when promoted (`bots/smoke-tool-leaves.mjs`)
- [x] Kill leftover H-scroll in tool flyouts if it returns
