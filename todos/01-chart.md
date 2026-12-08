# Chart engine

Owner paths: `src/chart/*`, `src/lib/indicators.ts`, `src/data/ohlc.ts`

## Stability

- [x] Zoom-out stays usable at `minBarSpacing` 0.5 across long series
- [x] Time range chips never overlap time axis canvas
- [x] Logical vs time/price drawing sync after scroll/zoom
- [x] Compare series path documented + one smoke check

## Scale dock

- [x] ⚙ menu Auto / Log / % / Invert
- [x] Persist scale prefs per symbol in localStorage
- [x] Crosshair + last-price line toggles in ⚙

## Series

- [x] Heikin Ashi / hollow candles / line / area style parity checks (`chartStyleSeries.ts` + `chartStyleSmoke.mjs`)
- [x] Volume pane height user-resizable
- [x] Whitespace / session breaks optional (`sessionBreaks.ts` + ⚙ Session breaks; default off = even spacing)
