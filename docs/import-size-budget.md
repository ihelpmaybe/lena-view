# Import size budget

Sizes are **Lena publish chunks only** — `react` and `react-dom`
stay **peer dependencies** in the host app.

## Subpaths

| Import | Use when |
|--------|----------|
| `lena-view/chart` | Embed: `LenaChart` + draw/coords helpers only |
| `lena-view/data` | Synthetic/demo bars (`generateBars`) without desk UI |
| `lena-view` | Full barrel: chart + components + feeds + indicators + desk hooks |
| `lena-view/components` | Desk chrome only |

**Do not** import `generateBars` from `lena-view` in a chart-only host — the root
entry statically pulls the components chunk. Use `lena-view/data` instead
(see `examples/minimal/`).

## Measure

```bash
npm run build:lib
npm run measure:import-size
```

Script: `scripts/measure-import-size.mjs`

### Budgets (gzip, `dist/lib` chunks)

| Slice | Ceiling |
|-------|---------|
| `lena-view/chart` | 17 kB |
| Root barrel (index + chart + components chunks) | 40 kB |
| Full ÷ chart ratio | ≥ 2× |

When the script passes it also checks that a simulated host bundle importing
`lena-view` is heavier than one importing `lena-view/chart` only.

## Measurements

### Current canvas renderer (2026-12-26)

| Slice | Gzip size | Result |
|-------|-----------|--------|
| `lena-view/chart` | 30.22 kB | Exceeds 17 kB budget |
| Root barrel | 75.38 kB | Exceeds 40 kB budget |
| `lena-view/data` | 1.46 kB | Smaller than the chart subpath |

The root-to-chart ratio is 2.49×, which meets the minimum of 2×. The existing budget limits remain unchanged pending a decision to reduce the bundles or revise the budgets.

### Previous measurements with Lightweight Charts

Roughly **~16.5 kB gzip** for chart-only vs **~37.7 kB gzip** for the root barrel
(`lena-view/data` stayed ~1.3 kB gzip for demo bars). Those measurements excluded the external `lightweight-charts` library. The current measurements include the in-house canvas renderer.