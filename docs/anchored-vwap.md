# Anchored VWAP (indicator path)

TradingView’s **Anchored VWAP** drawing (click-to-anchor on chart) is not implemented as a left-toolbar draw tool yet. Parity ships on the **indicator overlay** path instead.

## Add on chart

1. Top bar → **Indicators** (or `fx`).
2. **Add** tab → **Volume** → **Anchored VWAP** (session **VWAP** is the sibling entry).
3. Overlay line uses cumulative `(H+L+C)/3 × volume` from the anchor bar forward.

## Anchor bar parameter

For **Anchored VWAP**, the **Anchor bar** input is a **1-based** index into the loaded series (default `1` = first bar). Tune from the active-indicator list or legend param fields.

## Drawing catalog

The tools catalog lists **Anchored VWAP** as `map` → this indicator path (not a stub draw tool).

## Math module

`src/lib/indicators.ts` — `vwap`, `anchoredVwap`, `typicalPrice`. Chart wiring: `src/chart/attachVwapSeries.ts`.