# Compare series path

TradingView-style **compare** overlays a second symbol as a **% change from its first visible close**, on a hidden `compare` price scale. No cloud data — same **BarFeed** stack as the main chart.

## Data flow

```
desk.compare[]          useDeskState (toolbar toggles symbol, e.g. ETHUSD)
       │
       ▼
useCompareBars(desk, mainLen)
  └─ per symbol: createDefaultBarFeed({ seedPrice from watchlist })
       └─ fixture (fixtures/ohlc/*.json) when key matches, else synthetic
       └─ alignCompareBarsToMain(mainLen) — tail trim to main bar count
       │
       ▼
ChartCanvas → LenaChart compareBars={…}
       │
       ▼
rebuildSeries → comparePercentLineData(mainBars, leg)
       └─ LineSeries on priceScaleId "compare" (scale hidden)
```

## Key files

| Piece | Path |
|--------|------|
| Desk state | `src/hooks/useDeskState.ts` (`compare`, `setCompare`) |
| Fetch legs | `src/hooks/useCompareBars.ts` |
| % math + align | `src/chart/compareSeries.ts` |
| LW paint | `src/chart/rebuildSeries.ts` |
| Props | `src/chart/types.ts` (`compareBars?: Bar[][]`) |
| Toggle UI | `src/components/TopToolbar.tsx` → `CompareSymbolPickerModal` |
| Stable colors | `src/lib/symbolColor.ts` (`compare` scope) |
| % scale tie | `applyComparePriceScale` in `compareSeries.ts` + main `pctScale` |
| Legend rows | `IndicatorLegend` `compareSymbols` prop |

## Embed API

Pass `compareBars` directly on `LenaChart` / `LenaChartProps`; no desk hook required.

```tsx
<LenaChart bars={main} compareBars={[otherLeg]} … />
```

Each leg is `Bar[]`; times are re-indexed to `main` bar times inside `comparePercentLineData`.

## Watchlist drag → compare

Drag a watchlist row onto the chart stage (`ChartStage`). Payload MIME `application/x-lena-compare-symbol` → `desk.addCompareSymbol` (same BarFeed compare path as the picker).

## Dual pane (same interval)

Toolbar **layout** menu → **Dual pane**: two `LenaChart` embeds via `ChartCanvas` (`symbolOverride` on pane 2). Interval and style stay linked; compare overlays stay on the primary pane only.

## Smoke

```bash
node src/chart/compareSeriesSmoke.mjs
```

Checks % normalization, tail align, fixture `BTCUSD`/`1H`, synthetic fallback, drag/compare + dual-pane wiring.