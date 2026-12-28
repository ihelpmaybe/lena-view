import assert from "node:assert/strict";
import { buildPriceChart } from "./priceBasedCharts.ts";
import {
  buildCompressedLayout, compressedIndexToX, compressedXToIndex,
} from "./priceChartLayout.ts";
import { mainSeriesKind, CANDLE_FALLBACK_STYLES } from "./chartStyleSeries.ts";
import { linkedCrosshairAtTime } from "../lib/deskCrosshairLink.ts";

const make = (closes) => closes.map((close, i) => ({
  time: 1000 + i * 60,
  open: close,
  high: close + 0.5,
  low: close - 0.5,
  close,
  volume: 10,
}));
const pairs = (chart) => chart.elements.map((e) => [e.open, e.close]);

// Renko: fixed bricks, ignored noise, and two-brick reversals.
const renko = buildPriceChart(make([100, 100.5, 102, 101, 100, 99, 101]), "renko", { size: 1 });
assert.deepEqual(pairs(renko), [[100, 101], [101, 102], [101, 100], [100, 99], [100, 101]]);
assert.deepEqual(renko.elements.map((e) => e.direction), [1, 1, -1, -1, 1]);
assert.ok(renko.elements.every((e) => Math.abs(e.close - e.open) === 1));

// Kagi: extend existing lines, reverse at the threshold, and switch thickness at shoulders/waists.
const kagi = buildPriceChart(
  make([100, 104, 106, 105.5, 102, 104, 101, 107, 100]), "kagi", { size: 2 },
);
assert.deepEqual(pairs(kagi), [[100, 106], [106, 102], [102, 104], [104, 101], [101, 107], [107, 100]]);
assert.equal(kagi.elements[3].switchAt, 102);
assert.equal(kagi.elements[3].yang, true);
assert.equal(kagi.elements[4].yang, false);
assert.equal(kagi.elements[4].switchAt, 104);
assert.equal(kagi.elements[5].switchAt, 101);

// Point & Figure: discrete X/O columns with a three-box reversal.
const pnf = buildPriceChart(make([100, 101, 103, 101, 100, 102, 103]), "pnf", { size: 1 });
assert.deepEqual(pairs(pnf), [[101, 103], [102, 100], [101, 103]]);
assert.deepEqual(pnf.elements.map((e) => e.direction), [1, -1, 1]);
assert.deepEqual(
  pairs(buildPriceChart(make([100, 98, 99, 100]), "pnf", { size: 1, reversal: 2 })),
  [[99, 98], [99, 100]],
);

// Three-line break: reversals require breaking the range of the previous three lines.
const lb = buildPriceChart(make([100, 102, 103, 105, 104, 101, 99, 98, 100, 106]), "linebreak");
assert.deepEqual(pairs(lb), [[100, 102], [102, 103], [103, 105], [103, 99], [99, 98], [99, 106]]);
assert.deepEqual(
  pairs(buildPriceChart(make([100, 102, 99]), "linebreak", { lines: 1 })),
  [[100, 102], [100, 99]],
);

for (const style of ["renko", "kagi", "pnf", "linebreak"]) {
  assert.equal(mainSeriesKind(style), style);
  assert.deepEqual(buildPriceChart([], style).elements, []);
  assert.deepEqual(buildPriceChart(make([5, 5, 5]), style).elements, []);
  const tiny = make([0.00001, 0.000012, 0.000015, 0.000011, 0.000009]).map((b) => ({
    ...b, high: b.close * 1.01, low: b.close * 0.99,
  }));
  const chart = buildPriceChart(tiny, style);
  assert.ok(chart.elements.length > 0, `${style} supports small prices`);
  assert.ok(chart.elements.every((e) => Number.isFinite(e.open) && Number.isFinite(e.close)));

  const bars = make([100, 100.1, 100.2, 102, 102.1, 104, 101, 101.1, 105]);
  const before = structuredClone(bars);
  const data = buildPriceChart(bars, style, { size: 1 });
  const timeline = bars.map((b) => b.time);
  const index = new Map(timeline.map((t, i) => [t, i]));
  for (const view of [{ from: -0.5, to: 10 }, { from: 3.5, to: 8.5 }]) {
    const m = buildCompressedLayout(data, timeline, index, view);
    assert.ok(m);
    for (const slot of m.slots) {
      const x = compressedIndexToX(m, slot.index, 10, 800);
      const inverse = compressedXToIndex(m, x, 10, 800);
      assert.ok(Math.abs(compressedIndexToX(m, inverse, 10, 800) - x) < 1e-6);
    }
  }
  assert.deepEqual(bars, before, "source bars remain unchanged");
}
assert.equal(mainSeriesKind("columns"), "columns");
assert.equal(mainSeriesKind("highLow"), "highLow");
assert.equal(mainSeriesKind("area"), "area");
assert.deepEqual(CANDLE_FALLBACK_STYLES, []);

const bars = make([100, 102, 104]);
assert.deepEqual(
  linkedCrosshairAtTime(bars, { source: "main", time: 1070 }, "BTC"),
  { time: 1060, price: 102 },
);
assert.deepEqual(
  linkedCrosshairAtTime(bars, { source: "main", time: 1060, price: 103, symbol: "BTC" }, "BTC"),
  { time: 1060, price: 103 },
);
assert.deepEqual(
  linkedCrosshairAtTime(bars, { source: "main", time: 1060, price: 103, symbol: "ETH" }, "BTC"),
  { time: 1060, price: 102 },
);
assert.equal(linkedCrosshairAtTime(bars, { source: "main", time: 999 }, "BTC"), null);
assert.equal(linkedCrosshairAtTime(bars, { source: "main", time: NaN }, "BTC"), null);

console.log("priceBasedChartsSmoke: OK");
