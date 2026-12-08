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

console.log("tickBucketSmoke: OK");