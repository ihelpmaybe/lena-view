#!/usr/bin/env node
import assert from "node:assert/strict";

const {
  barsInCurrentSession,
  barsInTimeRange,
  computeVolumeProfileBins,
  fixedRangeVolumeProfileBins,
  anchoredVolumeProfileBins,
  menuVolumeProfileBins,
  profileBinsToJson,
  sessionVolumeProfileBins,
  computeProfileValueArea,
  utcDayKey,
} = await import("./volumeProfile.ts");

const day = 86_400;
const base = 1_700_000_000;
const bars = [
  { time: base, open: 10, high: 12, low: 9, close: 11, volume: 100 },
  { time: base + 3600, open: 11, high: 13, low: 10, close: 12, volume: 200 },
  { time: base + day, open: 12, high: 14, low: 11, close: 13, volume: 50 },
];

assert.equal(utcDayKey(base), utcDayKey(base + 3600));
assert.notEqual(utcDayKey(base), utcDayKey(base + day));

const twoSameDay = bars.slice(0, 2);
assert.equal(barsInCurrentSession(twoSameDay).length, 2);
assert.equal(barsInCurrentSession(bars).length, 1);

const bins = computeVolumeProfileBins(bars, 8);
assert.equal(bins.length, 8);
assert.ok(bins.some((b) => b.volume > 0));

const sessionBins = sessionVolumeProfileBins(bars, 8);
const fullVol = bins.reduce((s, b) => s + b.volume, 0);
const sessVol = sessionBins.reduce((s, b) => s + b.volume, 0);
assert.ok(sessVol < fullVol);

const json = profileBinsToJson(sessionBins, {
  symbol: "TEST",
  sessionUtcDay: utcDayKey(base),
});
assert.ok(json.includes('"bins"'));

const ranged = barsInTimeRange(bars, bars[0].time, bars[1].time);
assert.equal(ranged.length, 2);
const fixed = fixedRangeVolumeProfileBins(bars, bars[0].time, bars[1].time, 6);
assert.equal(fixed.length, 6);
const anchored = anchoredVolumeProfileBins(bars, bars[1].time, 6);
assert.ok(anchored.some((b) => b.volume > 0));
assert.equal(menuVolumeProfileBins("off", bars).length, 0);
assert.ok(menuVolumeProfileBins("fixed", bars, bars[0].time, bars[1].time).length > 0);

const va = computeProfileValueArea(bins);
assert.ok(va);
assert.ok(va.poc >= va.val && va.poc <= va.vah);

console.log("volumeProfileSmoke: OK");