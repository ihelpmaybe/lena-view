# Import size budget

Sizes are **Lena publish chunks only** — `react`, `react-dom`, and `lightweight-charts`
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

## Typical numbers (after `build:lib`)

Roughly **~16.5 kB gzip** for chart-only vs **~37.7 kB gzip** for the root barrel
(`lena-view/data` stays ~1.3 kB gzip for demo bars). Exact values are printed by the measure script.