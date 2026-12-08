# Forecast · Projection · Ghost Feed

Lena wires these catalog tools with **honest thin behavior** on existing drawing kinds — not a proprietary forecast engine or cloned feed replay.

| Catalog tool | Lena kind | Behavior |
|--------------|-----------|----------|
| **Forecast** | Long position box | Same two-click risk/reward box as Long Position; label `Forecast` on the box. |
| **Projection** | Extended line | Two-click infinite line through anchors; label `Projection`. |
| **Ghost Feed** | Extended line (ghost style) | Dashed, low-opacity extended segment — placeholder for TV “ghost bars”; no synthetic OHLC replay. |

**Long / Short Position** remain the full wire tools for trade boxes.

Implementation: `src/lib/forecastTools.ts` · `toolToKind` · `DrawingLayer` ghost stroke.