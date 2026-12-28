# Lena View

**Optional:** Pulse / Ethereum RPC and live HTTP feeds — desk boots offline without them.

Local chart front-end you can import. MIT. No accounts, no brokers, no SaaS tax.

> Rendering uses Lena View's built-in HTML canvas renderer.
> TradingView Lightweight Charts was removed on December 26, 2026. See [`PROVENANCE.md`](./PROVENANCE.md).
> This project is a local charting tool. See `NOTICE` + `TRADEMARKS.md`.

## Quick start (desk)

```bash
npm install
npm run dev          # http://127.0.0.1:5190/
npm run build:lib    # dist/lib for consumers
npm run typecheck    # tsc --noEmit
```

Demo bars are synthetic until you plug a feed.

![Lena View desk showing the BTCUSD hourly canvas chart in dark theme](public/screenshots/desk-dark.png)

**Minimal embed host** (chart only, no desk chrome): `npm run install:minimal` once, then
`npm run dev:minimal` → http://127.0.0.1:5192/ (see `examples/minimal/`). **Pulse / chain RPC is optional** — cold boot never requires it.

**Embedding examples** (no Storybook required): `npm run dev:embedding` → http://127.0.0.1:5193/ (see [`examples/embedding/`](./examples/embedding/README.md)). Pass `chartOnly` to `LenaChart` to remove the price-scale dock and time-range bar.

Security posture: local-only, no telemetry, no broker rails — see [`SECURITY.md`](./SECURITY.md).

## Install into another app

```bash
npm install /path/to/lena-view
# or: npm pack && npm install ./lena-view-0.2.0.tgz
```

Automated tarball proof (no registry): `npm run pack:proof` — see [`docs/pack-publish-dry-run.md`](./docs/pack-publish-dry-run.md).

Peers: `react`, `react-dom` (≥18).

**One-liner:** `import { LenaChart } from "lena-view/chart"; import { generateBars } from "lena-view/data"; import "lena-view/styles.css";` then
`<LenaChart bars={yourBars} symbol="…" interval="1H" chartStyle="candles" indicators={[]} logScale={false} pctScale={false} invertScale={false} autoScale={true} tool="cursor" drawings={[]} />`.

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

## Package exports (after `npm run build:lib`)

| Subpath | JS (import) | Types (`.d.ts`) |
|---------|-------------|-----------------|
| `lena-view` | `dist/lib/index.js` | `dist/lib/index.d.ts` |
| `lena-view/chart` | `dist/lib/chart.js` | `dist/lib/chart/index.d.ts` |
| `lena-view/data` | `dist/lib/data.js` | `dist/lib/data/index.d.ts` |
| `lena-view/components` | `dist/lib/components.js` | `dist/lib/components/index.d.ts` |
| `lena-view/styles.css` | `src/styles/lena.css` | — (CSS only) |
| `lena-view/tokens.css` | `src/styles/lena-tokens.css` | — (CSS only) |

Consumers resolve types from `dist/lib` only — not from `src/`. Run `build:lib` before `npm pack` / path install.

| Import | What you get |
|--------|----------------|
| `lena-view` | Chart + desk modules + helpers |
| `lena-view/chart` | Engine only |
| `lena-view/data` | Bars / intervals (no desk) |
| `lena-view/components` | Desk chrome |
| `lena-view/styles.css` | Dark styles |
| `lena-view/tokens.css` | Dark CSS custom properties only |

Scale **Auto / Log / % / Invert** → bottom-right **⚙** (`PriceScaleDock`).

## Dev bots (CLI only)

Not part of the desk UI. Do not mount a bot panel in the app.

```bash
npm run smoke:server   # :5191
npm run typecheck
npm run smoke:logic
npm run smoke:ui
npm run smoke:tools
npm run eval:golden    # RSI/MACD golden gate (`--break` must fail)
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
| [`docs/recipe-dark-host.md`](./docs/recipe-dark-host.md) | Dark host / zero white flash |
| [`SECURITY.md`](./SECURITY.md) | Local-only / no telemetry / no brokers |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | How to contribute |
| [`docs/release-checklist.md`](./docs/release-checklist.md) | Pre-tag quality gate |
| [`docs/rpc-polite-usage.md`](./docs/rpc-polite-usage.md) | Optional chain RPC — no hammer |
| [`docs/v0.1.0-tag.md`](./docs/v0.1.0-tag.md) | When to cut `v0.1.0` (doc only) |
| [`bots/PERF.md`](./bots/PERF.md) | Scroll FPS baselines + perf knobs |

AI handoff: open `TODO.md`, then `AGENTS.md`. Loop rules: `bots/AGENT-LOOP.md`.

## License / scope

- Lena View: **MIT**
- Chart renderer: **in-house HTML canvas (MIT)**
- No cloud charting service, social network, or broker integration
