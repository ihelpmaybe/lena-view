# Recipe — controlled indicators (parent-owned)

Keep the indicator list in React state so embed hosts can persist, sync panes, or gate tiers.

```tsx
import { useState } from "react";
import { LenaChart, type ActiveIndicator } from "lena-view/chart";

export function ControlledIndicators({ bars }: { bars: unknown[] }) {
  const [indicators, setIndicators] = useState<ActiveIndicator[]>([
    { id: "rsi", kind: "rsi", period: 14 },
  ]);

  // Parent owns updates — e.g. toolbar buttons call setIndicators(...)
  return (
    <LenaChart
      bars={bars as never}
      symbol="DEMO"
      interval="1H"
      chartStyle="candles"
      indicators={indicators}
      drawings={[]}
      tool="cursor"
    />
  );
}
```

LenaChart is **controlled** for indicators via the `indicators` prop — pass a new array when your host changes the list. Indicator math stays local; no cloud sync.