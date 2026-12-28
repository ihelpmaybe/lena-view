import assert from "node:assert/strict";

const values = new Map();
let blocked = false;
globalThis.localStorage = {
  getItem(key) {
    if (blocked) throw new Error("blocked");
    return values.get(key) ?? null;
  },
  setItem(key, value) {
    if (blocked) throw new Error("blocked");
    values.set(key, value);
  },
};

const prefs = await import("./offscreenDrawPrefs.ts");
assert.equal(prefs.loadOffscreenDrawEnabled(), false);
assert.equal(prefs.offscreenDrawingSupported(), false);
assert.equal(prefs.tryCreateOffscreenDrawBuffer(10, 10), null);

let changes = 0;
const unsubscribe = prefs.subscribeOffscreenDraw(() => changes++);
prefs.saveOffscreenDrawEnabled(true);
assert.equal(values.get("lena-view.offscreen-draw.v1"), "1");
assert.equal(prefs.loadOffscreenDrawEnabled(), true);
prefs.saveOffscreenDrawEnabled(false);
assert.equal(prefs.loadOffscreenDrawEnabled(), false);
assert.equal(changes, 2);

blocked = true;
prefs.saveOffscreenDrawEnabled(true);
assert.equal(prefs.loadOffscreenDrawEnabled(), true);
blocked = false;
prefs.saveOffscreenDrawEnabled(false);
assert.equal(prefs.loadOffscreenDrawEnabled(), false);
unsubscribe();
const before = changes;
prefs.saveOffscreenDrawEnabled(true);
assert.equal(changes, before);

globalThis.OffscreenCanvas = class {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }
};
assert.equal(prefs.offscreenCanvasSupported(), true);
assert.equal(prefs.offscreenDrawingSupported(), false);
globalThis.Path2D = class {};
assert.equal(prefs.offscreenDrawingSupported(), true);
const buffer = prefs.tryCreateOffscreenDrawBuffer(20.8, 0);
assert.equal(buffer.width, 20);
assert.equal(buffer.height, 1);
globalThis.OffscreenCanvas = class {
  constructor() {
    throw new Error("unavailable");
  }
};
assert.equal(prefs.tryCreateOffscreenDrawBuffer(10, 10), null);
console.log("offscreenDrawPrefsSmoke: OK");
