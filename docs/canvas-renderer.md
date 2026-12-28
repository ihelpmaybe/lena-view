# Canvas renderer

Lena View draws charts with its own HTML canvas renderer in `src/chart/canvasChart.ts`. Coordinate calculations are in `src/chart/canvasCoords.ts`. The React component `LenaChart` (`src/chart/LenaChart.tsx`) connects the renderer to the desk and to embedded hosts. See `PROVENANCE.md` for the renderer's history.

## Features

- **Chart styles:** bars, candlesticks, hollow candles, line, line with markers, step line, area, HLC area, baseline, columns, high-low, Heikin Ashi, Renko, line break, Kagi, and point and figure.
- **Price scales:** linear, logarithmic, percentage, index to 100, automatic scaling, and inversion.
- **Panes:** volume and other series can use separate panes. Oscillator indicators can use separate price scales.
- **Indicators:** overlay and oscillator indicators are calculated in a worker, with a synchronous fallback.
- **Crosshair:** normal, magnet, and hidden modes. Price and time labels appear across panes, and dual and quad layouts synchronize crosshairs by time.
- **Overlays:** drawings and tweet markers are rendered as SVG above the canvas by default. Chart settings also provide an experimental offscreen canvas drawing layer, which falls back to SVG when unavailable.
- **Export:** the desk exports the chart canvas as a PNG.
- **Embedding:** set `chartOnly` on `LenaChart` to hide the price-scale dock and time-range bar. See `examples/embedding/`.

## Interactions

| Input | Behavior |
|-------|----------|
| Mouse wheel | Zoom around the pointer |
| Horizontal wheel or Shift + wheel | Pan horizontally |
| Drag the plot | Pan through time |
| One-finger touch drag | Pan through time |
| Two-finger pinch | Zoom |
| Drag the price axis | Change the price scale |
| Double-click the price axis | Restore automatic price scaling |
| Double-click the time axis | Fit all bars |
| Drag a pane separator | Resize adjacent panes |
| Drop an X or Twitter post link | Pin the tweet at the dropped position on the timeline; the tweet is stored independently of the chart symbol |

`timeScale.minBarSpacing` limits how far the chart can zoom out. `timeScale.rightOffset` adds space after the last bar in the initial view. Scrolling and scaling can be disabled through `handleScroll` and `handleScale`.

## Direct use

```ts
import { CandlestickSeries, createChart } from "./src/chart/canvasChart";

const chart = createChart(document.getElementById("chart")!);
const candles = chart.addSeries(CandlestickSeries);
candles.setData([
  { time: 1700000000, open: 100, high: 105, low: 98, close: 103 },
]);
chart.timeScale().fitContent();

// When the host unmounts:
chart.remove();
```

React hosts should normally use `LenaChart` from `lena-view/chart`. Give the chart container an explicit height.

## Tests

```bash
npm run smoke:browser
npm run check:chart-deps
node bots/bench-canvas.mjs
```

Browser tests use Playwright Chromium and fall back to installed Microsoft Edge or Google Chrome. Set `LENA_BROWSER_CHANNEL` to choose a specific browser channel.
