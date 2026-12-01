# Lena View

Local chart front-end you can import. MIT. No accounts, no brokers, no SaaS tax.

Not affiliated with TradingView, Inc. Candles use
[TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/)
(Apache-2.0). See `NOTICE` + `TRADEMARKS.md`.

## Quick start (desk)

```bash
npm install
npm run dev          # http://127.0.0.1:5190/
npm run build:lib    # dist/lib for consumers
```

Demo bars are synthetic until you plug a feed.

## Install into another app

```bash
npm install /path/to/lena-view
# or: npm pack && npm install ./lena-view-0.1.0.tgz
```

Peers: `react`, `react-dom` (≥18). `lightweight-charts` is bundled.

```ts
import { useState } from "react";
import {
  LenaChart,
  LegendOhlc,
  PriceScaleDock,
  LENA_CHART_DEFAULTS,
  generateBars,
} from "lena-view";
import "lena-view/styles.css";

const bars = generateBars(42000, 500, 3600);

export function MyChart() {
  const [log, setLog] = useState(false);
  const [auto, setAuto] = useState(true);
  const [pct, setPct] = useState(false);
  const [invert, setInvert] = useState(false);

  return (
    <LenaChart
      bars={bars}
      symbol="BTCUSD"
      interval="1H"
      chartStyle="candles"
      indicators={[{ id: "vol", name: "Volume", pane: "separate", visible: true }]}
      logScale={log}
      pctScale={pct}
      invertScale={invert}
      autoScale={auto}
      tool="cursor"
      drawings={[]}
      onLogScale={setLog}
      onPctScale={setPct}
      onInvertScale={setInvert}
      onAutoScale={setAuto}
      chartOptions={{ layout: { textColor: "#aaa" } }}
    />
  );
}
```

| Import | What you get |
|--------|----------------|
| `lena-view` | Chart + desk modules + helpers |
| `lena-view/chart` | Engine only |
| `lena-view/components` | Desk chrome |
| `lena-view/styles.css` | Dark styles |

Scale **Auto / Log / % / Invert** → bottom-right **⚙** (`PriceScaleDock`).

## Dev bots (CLI only)

Not part of the desk UI. Do not mount a bot panel in the app.

```bash
npm run smoke:server   # :5191
npm run smoke:logic
npm run smoke:ui
npm run smoke:tools
npm run bots:build     # → bots/BUILD-NEXT.json
npm run bots:loop
```

## Docs map

| Doc | Role |
|-----|------|
| [`TODO.md`](./TODO.md) | **Rank 1→7** work order |
| [`todos/00-NOW.md`](./todos/00-NOW.md) | Current ≤5 leaves |
| [`AGENTS.md`](./AGENTS.md) | Rules for coding agents |
| [`HANDOFF.md`](./HANDOFF.md) | What ships today / how to run |
| [`ROADMAP.md`](./ROADMAP.md) | Long horizons |
| [`docs/INDEX.md`](./docs/INDEX.md) | Full doc index |
| [`SECURITY.md`](./SECURITY.md) | Local-only / no telemetry |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | How to contribute |

AI handoff: open `TODO.md`, then `AGENTS.md`. Loop rules: `bots/AGENT-LOOP.md`.

## License / scope

- Lena View: **MIT**
- Lightweight Charts: **Apache-2.0**
- Not a TradingView cloud / social / broker clone
