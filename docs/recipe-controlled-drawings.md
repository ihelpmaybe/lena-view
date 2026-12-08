# Recipe — controlled drawings state (parent-owned)

Keep drawings in React state above `LenaChart` so undo, persistence, and multi-pane hosts stay honest.

```tsx
import { useState } from "react";
import { LenaChart, type Drawing } from "lena-view";

export function ControlledChart({ bars }: { bars: /* Bar[] */ unknown[] }) {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <LenaChart
      bars={bars as never}
      symbol="DEMO"
      interval="1H"
      chartStyle="candles"
      indicators={[]}
      drawings={drawings}
      selectedDrawingId={selectedId}
      onAddDrawing={(d) => setDrawings((cur) => [...cur, d])}
      onReplaceDrawings={(next) => setDrawings(next)}
      onSelectDrawing={setSelectedId}
      onRemoveDrawing={(id) => setDrawings((cur) => cur.filter((x) => x.id !== id))}
      onClearDrawings={() => setDrawings([])}
    />
  );
}
```

Session-only by default — persist with your own storage; Lena does not sync drawings to a cloud.
