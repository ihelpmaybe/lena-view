#!/usr/bin/env node
/**
 * Node smoke: draw helpers, undo stack, hit-testing, patterns, channels, and spatial index.
 */
import assert from "node:assert/strict";

const {
  pushDrawingUndo,
  undoDrawing,
  redoDrawing,
  DRAWING_UNDO_MAX,
} = await import("./drawingUndoStack.ts");

const d0 = [];
const d1 = [
  {
    id: "t1",
    kind: "trend",
    a: { time: 1, price: 1 },
    b: { time: 2, price: 2 },
    color: "#fff",
  },
];
const d2 = [...d1, { id: "t2", kind: "horz", a: { time: 1, price: 3 }, b: { time: 2, price: 3 }, color: "#fff" }];

let stacks = { undo: [], redo: [] };
let current = d0;
({ stacks, next: current } = pushDrawingUndo(stacks, current, d1));
assert.equal(stacks.undo.length, 1);
assert.equal(stacks.redo.length, 0);
assert.equal(current.length, 1);
const placed = pushDrawingUndo(stacks, current, d2);
stacks = placed.stacks;
current = placed.next;
assert.equal(stacks.undo.length, 2);
assert.equal(placed.next.length, 2);

const undone = undoDrawing(stacks, d2);
assert.ok(undone);
assert.equal(undone.current.length, 1);
assert.equal(undone.stacks.undo.length, 1);
assert.equal(undone.stacks.redo.length, 1);

let redone = redoDrawing(undone.stacks, undone.current);
assert.ok(redone);
assert.equal(redone.current.length, 2);
assert.equal(redone.stacks.redo.length, 0);

for (let i = 0; i < DRAWING_UNDO_MAX + 5; i++) {
  const step = pushDrawingUndo(redone.stacks, redone.current, [
    ...redone.current,
    {
      id: `x-${i}`,
      kind: "vert",
      a: { time: i, price: i },
      b: { time: i + 1, price: i },
      color: "#fff",
    },
  ]);
  redone = { stacks: step.stacks, current: step.next };
}
assert.ok(redone.stacks.undo.length <= DRAWING_UNDO_MAX);

const { encodePatternDrawingText } = await import("./patternTools.ts");
const {
  isOneClickDrawKind,
  drawingLabel,
  isThreeClickDrawKind,
  isTextAnnotationTool,
  isArrowOneClickTool,
  isCalloutTool,
  arrowMarkerVariant,
  clickWasDrag,
  defaultAnnotationText,
  vertSecondAnchor,
  horzSecondAnchor,
  hitTestDrawing,
  measureRangeStats,
  formatMeasurePriceDelta,
  parallelChannelOffset,
  ONE_CLICK_DRAW_KINDS,
  THREE_CLICK_DRAW_KINDS,
} = await import("./drawings.ts");

assert.ok(ONE_CLICK_DRAW_KINDS.includes("vert"));
assert.ok(ONE_CLICK_DRAW_KINDS.includes("crossLine"));
assert.ok(ONE_CLICK_DRAW_KINDS.includes("text"));
assert.ok(isOneClickDrawKind("vert"));
assert.ok(isOneClickDrawKind("crossLine"));
assert.ok(isOneClickDrawKind("text"));
assert.equal(isOneClickDrawKind("trend"), false);
assert.ok(hitTestDrawing("crossLine", { x: 50, y: 60 }, { x: 50, y: 60 }, 52, 80));
assert.ok(hitTestDrawing("rect", { x: 10, y: 10 }, { x: 100, y: 80 }, 50, 40));
assert.ok(THREE_CLICK_DRAW_KINDS.includes("parallel"));
assert.ok(isThreeClickDrawKind("parallel"));
const off = parallelChannelOffset({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 40 });
assert.equal(off.x, 0);
assert.equal(off.y, 40);
const pVerts = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 50, y: 40 },
];
assert.ok(hitTestDrawing("parallel", pVerts[0], pVerts[1], 50, 2, pVerts));
assert.ok(hitTestDrawing("parallel", pVerts[0], pVerts[1], 50, 42, pVerts));
assert.ok(isTextAnnotationTool("note"));
assert.ok(!isTextAnnotationTool("callout"));
assert.ok(isCalloutTool("callout"));
assert.ok(isArrowOneClickTool("arrowMarkUp"));
assert.equal(arrowMarkerVariant("arrowMarkDown"), "down");
assert.equal(defaultAnnotationText("note"), "Note");
assert.equal(defaultAnnotationText("callout"), "Callout");
assert.ok(hitTestDrawing("callout", { x: 20, y: 80 }, { x: 120, y: 40 }, 125, 35, undefined, "Callout"));
assert.ok(hitTestDrawing("callout", { x: 20, y: 80 }, { x: 120, y: 40 }, 50, 60, undefined, "Callout"));
assert.ok(hitTestDrawing("arrow", { x: 50, y: 50 }, { x: 50, y: 50 }, 52, 52, undefined, "up"));
assert.ok(!hitTestDrawing("arrow", { x: 50, y: 50 }, { x: 100, y: 50 }, 10, 10, undefined, "up"));
assert.ok(clickWasDrag({ x: 0, y: 0 }, { clientX: 20, clientY: 0 }));
assert.ok(!clickWasDrag({ x: 0, y: 0 }, { clientX: 4, clientY: 4 }));

const click = { time: 1_700_000_000, price: 55 };
const bars = [
  { time: 1_700_000_100, high: 70, low: 45 },
  { time: 1_700_000_200, high: 62, low: 40 },
];
const v = vertSecondAnchor(click, bars);
assert.equal(v.time, click.time);
assert.equal(v.price, 40);

const h = horzSecondAnchor(click, bars);
assert.equal(h.price, click.price);
assert.equal(h.time, bars[bars.length - 1].time);

assert.ok(hitTestDrawing("vert", { x: 100, y: 10 }, { x: 100, y: 200 }, 105, 50));
assert.ok(!hitTestDrawing("vert", { x: 100, y: 10 }, { x: 100, y: 200 }, 120, 50));

const polyVerts = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
];
assert.ok(hitTestDrawing("polyline", polyVerts[0], polyVerts[2], 50, 0, polyVerts));
assert.ok(!hitTestDrawing("polyline", polyVerts[0], polyVerts[2], 200, 50, polyVerts));

const abcdVerts = [
  { x: 0, y: 100 },
  { x: 40, y: 40 },
  { x: 80, y: 90 },
  { x: 120, y: 30 },
];
const abcdText = encodePatternDrawingText("abcdPattern");
assert.equal(drawingLabel("polyline", abcdText), "ABCD Pattern");
assert.ok(hitTestDrawing("polyline", abcdVerts[0], abcdVerts[3], 40, 40, abcdVerts, abcdText));

const hsVerts = [
  { x: 0, y: 80 },
  { x: 30, y: 100 },
  { x: 60, y: 40 },
  { x: 90, y: 100 },
  { x: 120, y: 80 },
];
const hsText = encodePatternDrawingText("headShoulders");
assert.ok(hitTestDrawing("polyline", hsVerts[0], hsVerts[4], 60, 100, hsVerts, hsText));

const drivesVerts = [
  { x: 0, y: 90 },
  { x: 20, y: 50 },
  { x: 40, y: 80 },
  { x: 60, y: 35 },
  { x: 80, y: 70 },
  { x: 100, y: 30 },
  { x: 120, y: 60 },
];
const drivesText = encodePatternDrawingText("threeDrives");
assert.equal(drawingLabel("polyline", drivesText), "Three Drives");
assert.ok(hitTestDrawing("polyline", drivesVerts[0], drivesVerts[6], 60, 35, drivesVerts, drivesText));

const elliottVerts = [
  { x: 0, y: 100 },
  { x: 30, y: 40 },
  { x: 60, y: 90 },
  { x: 90, y: 50 },
  { x: 120, y: 80 },
];
const impulseText = encodePatternDrawingText("elliottImpulse");
assert.equal(drawingLabel("polyline", impulseText), "Elliott Impulse (12345)");
assert.ok(hitTestDrawing("polyline", elliottVerts[0], elliottVerts[4], 30, 40, elliottVerts, impulseText));

const abcVerts = [
  { x: 0, y: 80 },
  { x: 50, y: 30 },
  { x: 100, y: 70 },
];
const abcText = encodePatternDrawingText("elliottCorrection");
assert.equal(drawingLabel("polyline", abcText), "Elliott Correction (ABC)");
assert.ok(hitTestDrawing("polyline", abcVerts[0], abcVerts[2], 50, 30, abcVerts, abcText));

const wxyVerts = [
  { x: 0, y: 70 },
  { x: 40, y: 40 },
  { x: 80, y: 60 },
];
const wxyText = encodePatternDrawingText("elliottDoubleCombo");
assert.ok(hitTestDrawing("polyline", wxyVerts[0], wxyVerts[2], 40, 40, wxyVerts, wxyText));

const cycleVerts = [
  { x: 40, y: 50 },
  { x: 120, y: 80 },
];
const cycleText = encodePatternDrawingText("timeCycles");
assert.equal(drawingLabel("polyline", cycleText), "Time Cycles");
assert.ok(hitTestDrawing("polyline", cycleVerts[0], cycleVerts[1], 120, 200, cycleVerts, cycleText));
assert.ok(!hitTestDrawing("polyline", cycleVerts[0], cycleVerts[1], 503, 7, cycleVerts, cycleText));

assert.ok(hitTestDrawing("path", { x: 0, y: 50 }, { x: 100, y: 50 }, 50, 52));
assert.ok(hitTestDrawing("text", { x: 50, y: 80 }, { x: 50, y: 80 }, 55, 78));
assert.ok(!hitTestDrawing("text", { x: 50, y: 80 }, { x: 50, y: 80 }, 10, 10));
assert.ok(hitTestDrawing("measure", { x: 10, y: 10 }, { x: 100, y: 80 }, 50, 40));
assert.ok(!hitTestDrawing("measure", { x: 10, y: 10 }, { x: 100, y: 80 }, 200, 200));
assert.ok(hitTestDrawing("vpFixed", { x: 10, y: 10 }, { x: 100, y: 80 }, 50, 40));
assert.ok(hitTestDrawing("vpAnchored", { x: 100, y: 10 }, { x: 100, y: 200 }, 102, 50));

const mBars = [{ time: 100 }, { time: 200 }, { time: 300 }, { time: 400 }];
const m = measureRangeStats({ time: 100, price: 50 }, { time: 350, price: 55 }, mBars);
assert.equal(m.barCount, 3);
assert.ok(m.priceLine.includes("+"));
assert.equal(formatMeasurePriceDelta(-1.25), "−1.25");

assert.ok(THREE_CLICK_DRAW_KINDS.includes("fibExt"));
assert.ok(THREE_CLICK_DRAW_KINDS.includes("fibChannel"));
assert.ok(THREE_CLICK_DRAW_KINDS.includes("pitchfork"));
assert.ok(THREE_CLICK_DRAW_KINDS.includes("pitchfan"));
assert.ok(isThreeClickDrawKind("fibExt"));
assert.ok(isThreeClickDrawKind("fibChannel"));
assert.ok(isThreeClickDrawKind("pitchfork"));
assert.ok(isThreeClickDrawKind("pitchfan"));
assert.equal(isThreeClickDrawKind("fib"), false);

const { runDrawingGeoSmokes } = await import("./drawingsSmokeGeo.mjs");
runDrawingGeoSmokes();

console.log("drawingsSmoke: OK");
