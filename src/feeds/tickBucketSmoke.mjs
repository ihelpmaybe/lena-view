#!/usr/bin/env node
/**
 * Node smoke: streaming tick → OHLCV bar buckets (no browser, no Pulse).
 */
import assert from "node:assert/strict";
import {
  alignBarOpenTime,
  bucketTicksIntoBars,
  createTickBarBucket,
} from "./tickBucket.ts";

assert.equal(alignBarOpenTime(125, 60), 120);
assert.equal(alignBarOpenTime(60, 60), 60);

const bucket = createTickBarBucket(60);
const a = bucket.push({ time: 100, price: 10, size: 1 });
assert.equal(a.closedBar, undefined);
assert.equal(a.bar.open, 10);
assert.equal(a.bar.close, 10);
assert.equal(a.bar.volume, 1);

const b = bucket.push({ time: 110, price: 12, size: 2 });
assert.equal(b.bar.open, 10);
assert.equal(b.bar.high, 12);
assert.equal(b.bar.low, 10);
assert.equal(b.bar.close, 12);
assert.equal(b.bar.volume, 3);

const c = bucket.push({ time: 180, price: 9, size: 5 });
assert.ok(c.closedBar);
assert.equal(c.closedBar.time, 60);
assert.equal(c.closedBar.close, 12);
assert.equal(c.bar.time, 180);
assert.equal(c.bar.open, 9);

const batch = bucketTicksIntoBars(
  [
    { time: 0, price: 1, size: 1 },
    { time: 30, price: 3, size: 1 },
    { time: 60, price: 2, size: 10 },
  ],
  "1m",
);
assert.equal(batch.length, 2);
assert.equal(batch[0].time, 0);
assert.equal(batch[0].high, 3);
assert.equal(batch[0].volume, 2);
assert.equal(batch[1].time, 60);
assert.equal(batch[1].close, 2);
assert.equal(batch[1].volume, 10);

// Negative and zero volume ticks clamp safely to 0
const volBars = bucketTicksIntoBars(
  [
    { time: 120, price: 5, size: 0 },
    { time: 125, price: 6, size: -10 },
    { time: 130, price: 4, size: 2.5 },
  ],
  "1m",
);
assert.equal(volBars.length, 1);
assert.equal(volBars[0].volume, 2.5);
assert.equal(volBars[0].high, 6);
assert.equal(volBars[0].low, 4);

// Day-boundary alignment (UTC midnight) + multiple intervals
assert.equal(alignBarOpenTime(86400 + 3661, 86400), 86400);
assert.equal(alignBarOpenTime(-0, 60), 0);
assert.ok(Object.is(alignBarOpenTime(-0, 60), 0));
const dayBars = bucketTicksIntoBars(
  [
    { time: 86399, price: 100, size: 1 },
    { time: 86400, price: 102, size: 3 },
  ],
  "1D",
);
assert.equal(dayBars.length, 2);
assert.equal(dayBars[0].time, 0);
assert.equal(dayBars[1].time, 86400);

// Equal-timestamp ticks preserve arrival order; out-of-order earlier tick in same bucket updates open without clobbering close
const oooBars = bucketTicksIntoBars(
  [
    { time: 210, price: 20, size: 1 },
    { time: 200, price: 15, size: 2 },
    { time: 210, price: 22, size: 3 },
  ],
  60,
);
assert.equal(oooBars.length, 1);
assert.equal(oooBars[0].open, 15);
assert.equal(oooBars[0].close, 22);
assert.equal(oooBars[0].high, 22);
assert.equal(oooBars[0].low, 15);
assert.equal(oooBars[0].volume, 6);

console.log("tickBucketSmoke: OK");