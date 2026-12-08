# Recipe — dark host (zero white flash)

Minimal Vite/HTML host that mounts **LenaChart only** (no desk chrome).

## Hard rules

1. Paint **black** in `<head>` before any module script.
2. Import `lena-view/styles.css` (or copy tokens) so panes stay dark.
3. Pass bars from a `BarFeed` / fixture / `generateBars` — never require Pulse RPC to boot.

## Vite snippet

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Lena host</title>
    <style>
      html, body, #root {
        margin: 0;
        width: 100%;
        height: 100%;
        background: #000;
        color: #d1d4dc;
      }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

```tsx
import { LenaChart, generateBars } from "lena-view";
import "lena-view/styles.css";

const bars = generateBars(42000, 500, 3600);

export function App() {
  return (
    <div style={{ width: "100%", height: "100%", background: "#000" }}>
      <LenaChart
        bars={bars}
        symbol="BTCUSD"
        interval="1H"
        chartStyle="candles"
        indicators={[{ id: "vol", name: "Volume", pane: "separate", visible: true }]}
        logScale={false}
        pctScale={false}
        invertScale={false}
        autoScale={true}
        tool="cursor"
        drawings={[]}
      />
    </div>
  );
}
```

## Package exports used

| Import | Role |
|--------|------|
| `lena-view` | `LenaChart`, `generateBars` |
| `lena-view/chart` | engine-only if you want a thinner graph |
| `lena-view/styles.css` | dark tokens |

See also `examples/minimal/` when present.
