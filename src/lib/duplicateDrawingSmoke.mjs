#!/usr/bin/env node
import assert from "node:assert/strict";
import { duplicateDrawing, isDuplicateDrawingHotkey } from "./duplicateDrawing.ts";

const key = { key: "d", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false };
assert.equal(isDuplicateDrawingHotkey(key), true);
assert.equal(isDuplicateDrawingHotkey({ ...key, ctrlKey: false, metaKey: true }), true);
assert.equal(isDuplicateDrawingHotkey({ ...key, ctrlKey: false }), false);
assert.equal(isDuplicateDrawingHotkey({ ...key, shiftKey: true }), false);
assert.equal(isDuplicateDrawingHotkey({ ...key, altKey: true }), false);
assert.equal(isDuplicateDrawingHotkey({ ...key, key: "z" }), false);

const source = {
  id: "original",
  kind: "polyline",
  a: { time: 1000, price: 100 },
  b: { time: 2000, price: 120 },
  points: [
    { time: 1000, price: 100 },
    { time: 1500, price: 110 },
    { time: 2000, price: 120 },
  ],
  color: "#123456",
  strokeWidth: 3,
  lineStyle: "dashed",
  locked: true,
};
const before = structuredClone(source);
const copy = duplicateDrawing(source, "copy", 60);
assert.equal(copy.id, "copy");
assert.equal(copy.a.time, 1120);
assert.equal(copy.points.length, 3);
assert.equal(copy.points[1].time - copy.a.time, 500);
assert.ok(Math.abs((copy.points[2].price - copy.a.price) - 20) < 1e-9);
assert.equal(copy.color, source.color);
assert.equal(copy.strokeWidth, 3);
assert.equal(copy.lineStyle, "dashed");
assert.equal(copy.locked, false);
copy.points[0].price = 0;
assert.deepEqual(source, before);

const horizontal = duplicateDrawing({ ...source, kind: "horz", points: undefined }, "h", 60);
assert.equal(horizontal.a.time, source.a.time);
assert.notEqual(horizontal.a.price, source.a.price);
const vertical = duplicateDrawing({ ...source, kind: "vert", points: undefined }, "v", 60);
assert.notEqual(vertical.a.time, source.a.time);
assert.equal(vertical.a.price, source.a.price);

const pattern = {
  ...source,
  kind: "barsPattern",
  points: undefined,
  barsPattern: { basePrice: 100, candles: [{ open: 100, high: 102, low: 99, close: 101 }] },
};
const patternCopy = duplicateDrawing(pattern, "p", 60);
patternCopy.barsPattern.candles[0].open = 1;
assert.equal(pattern.barsPattern.candles[0].open, 100);

console.log("duplicateDrawingSmoke: OK");
