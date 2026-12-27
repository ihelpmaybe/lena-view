# Desk layout & crosshair sync

A dedicated **2×2 layout** is not implemented as a separate layout engine. Use **Dual pane (same interval)** in the top toolbar — two charts side by side, shared interval, independent symbols.

When dual layout is active, crosshair position **syncs by bar time** between the primary pane and pane 2: moving the crosshair on either chart aligns the other chart to the same timestamp (price comes from each chart’s own series at that time).

Toggle layout: toolbar **layout** menu → Single chart | Dual pane.

Implementation: `src/lib/deskCrosshairLink.ts` · `useDeskState` `linkedCrosshair` · `LenaChart` `setCrosshairPosition`.