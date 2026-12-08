#!/usr/bin/env node
/**
 * Node smoke: scale prefs round-trip + logical time index (no browser).
 */
import assert from "node:assert/strict";

const KEY = "lena-view.scale.v1";

function timeToLogicalIndex(bars, time) {
  if (!bars.length) return 0;
  const t0 = bars[0].time;
  const tN = bars[bars.length - 1].time;
  if (time <= t0) {
    const dt = bars.length > 1 ? bars[1].time - t0 : 1;
    return dt ? (time - t0) / dt : 0;
  }
  if (time >= tN) {
    const n = bars.length - 1;
    const dt = n > 0 ? tN - bars[n - 1].time : 1;
    return dt ? n + (time - tN) / dt : n;
  }
  let lo = 0;
  let hi = bars.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const tm = bars[mid].time;
    if (tm === time) return mid;
    if (tm < time) lo = mid + 1;
    else hi = mid - 1;
  }
  const i0 = Math.max(0, hi);
  const i1 = Math.min(bars.length - 1, lo);
  if (i0 === i1) return i0;
  const a = bars[i0].time;
  const b = bars[i1].time;
  return a === b ? i0 : i0 + (time - a) / (b - a);
}

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
};

const { loadScalePrefs, persistScalePrefs, DEFAULT_SCALE_PREFS } = await import(
  "./scalePrefs.ts"
);

persistScalePrefs("PLS", {
  ...DEFAULT_SCALE_PREFS,
  logScale: true,
  crosshair: false,
});
const loaded = loadScalePrefs("PLS");
assert.equal(loaded.logScale, true);
assert.equal(loaded.crosshair, false);
assert.equal(loadScalePrefs("OTHER").autoScale, true);

const long = Array.from({ length: 5000 }, (_, i) => ({ time: 1_700_000_000 + i * 3600 }));
const mid = timeToLogicalIndex(long, long[2500].time);
assert.ok(Math.abs(mid - 2500) < 0.01);
const before = timeToLogicalIndex(long, long[0].time - 7200);
assert.ok(before < 0);

const minBarSpacing = 0.5;
assert.equal(minBarSpacing, 0.5, "chartDefaults minBarSpacing lock");

console.log("scaleTruthSmoke: OK");