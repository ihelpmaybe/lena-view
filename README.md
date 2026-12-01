# Lena View

**Open chart front-end you can import into your own app.** Local tools + data.
MIT. No accounts, no broker backend, no “platform” tax.

Not affiliated with TradingView, Inc. TradingView® is a trademark of
TradingView, Inc. Candles use [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/)
(Apache-2.0) — attribution stays on the canvas. See `NOTICE`.

## Agent / handoff (start here if you’re an AI)

1. `ROADMAP.md` (zoomed-out H0–H9) → `AGENTS.md` → `HANDOFF.md`
2. `TODO.md` → `todos/00-NOW.md` → deeper lanes (`todos/01`…`15`, fib/patterns, …)
3. Forever loop: `todos/FOREVER.md` + `bots/AGENT-LOOP.md` + `bots/BUILD-NEXT.json`

Human: point another agent at this repo and walk away — it should refill work from the roadmap, not stop early.

## Why

Charting shouldn’t mean renting someone else’s SaaS. Grab the modules, wire your
feed, ship.

## Install (into another project)

From this folder (or your copy):

```bash
npm install /path/to/lena-view
# or: npm pack  →  npm install ./lena-view-0.1.0.tgz
```

Peer deps: `react`, `react-dom` (≥18). `lightweight-charts` comes with the package.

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
      // optional: tweak grid / price / date axis on top of LENA_CHART_DEFAULTS
      chartOptions={{ layout: { textColor: "#aaa" } }}
    />
  );
}
```

### Entry points

| Import | What you get |
|--------|----------------|
| `lena-view` | Chart + desk modules + helpers |
| `lena-view/chart` | Engine only (`LenaChart`, drawings, `LENA_CHART_DEFAULTS`, coords) |
| `lena-view/components` | Desk chrome (`LegendOhlc`, toolbars, panels) |
| `lena-view/styles.css` | Dark desk styles |

Scale **Auto / Log / % / Invert** live in the bottom-right **⚙** menu (`PriceScaleDock`).

## Run the full desk (this repo)

```bash
npm install
npm run dev          # http://127.0.0.1:5190/
npm run build:lib    # dist/lib for consumers
```

## Bots (CLI only — not in the desk UI)

Smokers/builder are **dev scripts**, not product chrome. Do not mount them in the app.

```bash
npm run smoke:server   # http://127.0.0.1:5191/
npm run smoke:logic
npm run smoke:ui
npm run smoke:tools
npm run bots:build     # → bots/BUILD-NEXT.json
npm run bots:loop
```

## License

- Lena View: **MIT**
- Lightweight Charts: **Apache-2.0** (upstream)

## Scope

Personal / OSS. Demo series is synthetic until you plug a feed. Not a clone of
TradingView’s cloud, social, or broker stack.
