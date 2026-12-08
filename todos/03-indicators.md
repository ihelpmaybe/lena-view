# Indicators

Owner paths: `src/lib/indicators.ts`, `src/lib/indicatorMeta.ts`, `src/components/IndicatorModal.tsx`, `src/components/IndicatorLegend.tsx`, `src/chart/rebuildSeries.ts`

## Done

- [x] SMA / EMA / Bollinger / MACD / RSI math modules
- [x] Modal opens on **Add** (catalog) so RSI is clickable
- [x] Legend: hide / remove / period tune
- [x] Stochastic %K/%D series + separate pane; MACD fast/slow/signal settings (modal + legend)
- [x] Stochastic RSI series + separate pane (RSI / Stoch / %D settings)
- [x] ATR / ADX / CCI / OBV / MFI wired like RSI
- [x] Awesome Oscillator / Williams %R / Fisher

## Next
- [x] Indicator settings popover (not only period)
- [x] Drag legend row to reorder
- [x] Object tree ↔ legend stay in sync (smoke) — `npm run smoke:object-tree`

## Nested

- [x] Template presets (e.g. “momentum pack”) — `indicatorPresets.ts` + modal Presets row
- [x] Export indicator values CSV (optional) — `npm run smoke:indicator-export`
