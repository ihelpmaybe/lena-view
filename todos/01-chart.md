# Chart engine

Owner paths: `src/chart/*`, `src/lib/indicators.ts`, `src/data/ohlc.ts`

## Stability

- [ ] Zoom-out stays usable at `minBarSpacing` 0.5 across long series
- [ ] Time range chips never overlap time axis canvas
- [ ] Logical vs time/price drawing sync after scroll/zoom
- [ ] Compare series path documented + one smoke check

## Scale dock

- [x] ⚙ menu Auto / Log / % / Invert
- [ ] Persist scale prefs per symbol in localStorage
- [ ] Crosshair + last-price line toggles in ⚙

## Series

- [ ] Heikin Ashi / hollow candles / line / area style parity checks
- [ ] Volume pane height user-resizable
- [ ] Whitespace / session breaks optional
