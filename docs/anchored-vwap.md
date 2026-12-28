# Anchored VWAP

**Anchored VWAP** is available as a click-to-anchor drawing tool and as an indicator overlay. Both calculate the cumulative volume-weighted average of the typical price `(H+L+C)/3` from the anchor bar forward.

## Drawing tool

1. In the left toolbar, open the **Measure** flyout and select **Anchored VWAP**.
2. Click a bar on the chart. One click anchors the drawing to that bar.
3. The line runs from the anchor bar through the latest displayed bar and updates as new bars arrive. During replay, it uses only the bars currently displayed.

Select the line or its anchor to edit its color, stroke width, or line style. Drag the drawing horizontally to another bar to recalculate it from the new anchor. You can create multiple Anchored VWAP drawings, and hide, lock, copy, or delete them like other drawings. Enable **Stay in drawing mode** to place several anchors in succession.

If the anchor bar has no volume, the line starts at the first subsequent bar with accumulated volume. If none of the bars from the anchor onward have volume, only the anchor marker is shown.

## Indicator overlay

1. Top bar → **Indicators** (or `fx`).
2. **Add** tab → **Volume** → **Anchored VWAP** (session **VWAP** is the sibling entry).
3. Overlay line uses cumulative `(H+L+C)/3 × volume` from the anchor bar forward.

### Anchor bar parameter

For the **Anchored VWAP** indicator, the **Anchor bar** input is a **1-based** index into the loaded series (default `1` = first bar). Tune from the active-indicator list or legend param fields.

## Drawing catalog

The tools catalog lists **Anchored VWAP** as `wire` → the `anchoredVwap` drawing tool.

## Implementation

- `src/lib/indicators.ts` — `vwap`, `anchoredVwap`, `typicalPrice`.
- `src/lib/anchoredVwapDrawing.ts` and `src/chart/drawingLayerVwap.tsx` — drawing calculation and rendering.
- `src/chart/attachVwapSeries.ts` — indicator chart wiring.
