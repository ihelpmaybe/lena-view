# Desk layout & crosshair sync

The top toolbar's layout menu offers three layouts:

- **Single chart**: one chart.
- **Dual pane**: two charts side by side.
- **Quad**: four charts in a 2×2 grid.

Multi-chart layouts share the interval, and each pane can display an independent symbol.

When dual or quad layout is active, the crosshair synchronizes by bar time across the charts. Each pane displays crosshair price and time labels.

Implementation: `src/components/ChartStage.tsx` · `src/lib/deskCrosshairLink.ts` · `useDeskState` `linkedCrosshair` · `LenaChart` `setCrosshairPosition`.
