#!/usr/bin/env node
/**
 * Node smoke: session break time mapping (no browser).
 */
import assert from "node:assert/strict";

const {
  compressBarTimes,
  expandSessionBarTimes,
  mapBarsForSessionBreaks,
} = await import("./sessionBreaks.ts");

const step = 3600;
const base = 1_700_000_000;
const bars = Array.from({ length: 48 }, (_, i) => ({
  time: base + i * step,
  open: 100,
  high: 101,
  low: 99,
  close: 100,
  volume: 1000,
}));

const compressed = compressBarTimes(bars, step);
for (let i = 1; i < compressed.length; i++) {
  assert.equal(compressed[i].time - compressed[i - 1].time, step);
}

const expanded = expandSessionBarTimes(bars, step);
let sawWide = false;
for (let i = 1; i < expanded.length; i++) {
  if (expanded[i].time - expanded[i - 1].time > step * 2) sawWide = true;
}
assert.ok(sawWide, "intraday expand should add overnight gaps");

assert.equal(mapBarsForSessionBreaks(bars, step, false).length, bars.length);
assert.equal(mapBarsForSessionBreaks(bars, step, true).length, bars.length);

console.log("sessionBreaksSmoke: OK");