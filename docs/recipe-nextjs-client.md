# Recipe — Next.js (client-only) dynamic import

Lightweight Charts and Lena View need the browser. Load them only on the client.

## App Router page

```tsx
"use client";

import dynamic from "next/dynamic";

const LenaHost = dynamic(() => import("../components/LenaHost"), {
  ssr: false,
  loading: () => (
    <div style={{ width: "100%", height: "100%", background: "#000" }} />
  ),
});

export default function ChartPage() {
  return (
    <main style={{ margin: 0, height: "100vh", background: "#000" }}>
      <LenaHost />
    </main>
  );
}
```

## Host component

```tsx
"use client";

import { useEffect, useState } from "react";
import { LenaChart, generateBars } from "lena-view";
import "lena-view/styles.css";

export default function LenaHost() {
  const [bars, setBars] = useState(() => generateBars(120));
  useEffect(() => {
    setBars(generateBars(120));
  }, []);
  return (
    <LenaChart
      bars={bars}
      symbol="DEMO"
      interval="1H"
      chartStyle="candles"
      indicators={[]}
    />
  );
}
```

## Notes

- Paint `#000` on the route shell before the dynamic chunk resolves (zero white flash).
- Do not import `lena-view` from a Server Component.
- Exact dependency versions — see `CONTRIBUTING.md`.
