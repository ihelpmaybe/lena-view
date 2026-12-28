#!/usr/bin/env node
/**
 * Node smoke: Heikin / hollow / line / area style routing (no browser).
 */
import assert from "node:assert/strict";

const { generateBars, toHeikinAshi } = await import("../data/ohlc.ts");
const {
  CANDLE_FALLBACK_STYLES,
  candlestickSeriesOptions,
  heikinAshiInvariants,
  mainSeriesKind,
  prepareMainBars,
  usesClosePointUpdate,
} = await import("./chartStyleSeries.ts");

const sample = generateBars(100, 120, 3600, 42);
const ha = prepareMainBars(sample, "heikin");
assert.ok(ha.length === sample.length);
assert.ok(heikinAshiInvariants(ha));
assert.ok(toHeikinAshi(sample).every((b, i) => b.close === ha[i].close));

assert.equal(mainSeriesKind("line"), "line");
assert.equal(mainSeriesKind("area"), "area");
assert.equal(mainSeriesKind("hollow"), "candlestick");
assert.equal(mainSeriesKind("heikin"), "candlestick");
assert.equal(mainSeriesKind("bars"), "bar");

assert.equal(usesClosePointUpdate("line"), true);
assert.equal(usesClosePointUpdate("area"), true);
assert.equal(usesClosePointUpdate("candles"), false);
assert.equal(usesClosePointUpdate("hollow"), false);

const hollow = candlestickSeriesOptions("hollow");
const candles = candlestickSeriesOptions("candles");
assert.equal(hollow.upColor, "#000000");
assert.equal(hollow.borderUpColor, "#089981");
assert.equal(candles.upColor, "#089981");

for (const id of ["candles", "hollow", "heikin", ...CANDLE_FALLBACK_STYLES]) {
  assert.equal(mainSeriesKind(id), "candlestick");
}

for (const id of ["renko", "kagi", "pnf", "linebreak", "columns", "highLow"]) {
  assert.equal(mainSeriesKind(id), id);
}

console.log("chartStyleSmoke: OK");