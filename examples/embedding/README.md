# Embedding examples

A small Vite gallery of Lena View embeds. It uses the dependencies installed at the repository root and runs entirely on local data.

From the repository root:

```powershell
npm run dev:embedding
npm run typecheck:embedding
npm run build:embedding
npm run test:embedding
```

Open http://127.0.0.1:5193/. Each example has its own URL fragment, such as `#indicators`. The browser test starts its own server and uses Microsoft Edge if Playwright's bundled Chromium is unavailable. Set `LENA_BROWSER_CHANNEL=msedge` to select Edge directly.

| Example | Source |
| --- | --- |
| Basic chart and chart styles | `src/BasicEmbed.tsx` |
| Controlled indicators | `src/IndicatorsEmbed.tsx` |
| Custom JSON data feed | `src/CustomFeedEmbed.tsx`, `src/jsonFeed.ts` |
| Controlled drawings | `src/DrawingsEmbed.tsx` |
| Chart only | `src/ChartOnlyEmbed.tsx` |
| Chart themes | `src/ThemedEmbed.tsx` |

The components import the public `lena-view` entry points. This gallery maps those imports to the current repository source in `vite.config.ts`. To use the published or built package in a separate host, copy a component and import `lena-view/styles.css`; see `../minimal/` for a host that consumes the built package. Give the chart container an explicit height.

Set `<LenaChart ... chartOnly />` to remove the price-scale dock and time-range bar. The canvas, axes, indicators, drawings, and pan/zoom interactions remain available. Omitting `chartOnly` or setting it to `false` keeps both controls.
