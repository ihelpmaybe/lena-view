#!/usr/bin/env node
/**
 * Node smoke: one-click draw helpers (Vertical Line anchors, kind guards).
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

let undone = undoDrawing(stacks, d2);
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
  fibExtensionPrice,
  hitTestDrawing,
  measureRangeStats,
  formatMeasurePriceDelta,
  pickDrawingAt,
  offsetDrawing,
  parallelChannelOffset,
  fibChannelRailPoint,
  fibCirclesMaxRadius,
  fibSpeedArcsSvgPaths,
  fibSpiralScreenPoints,
  fibWedgeSegments,
  cyclicLinesScreenLineYs,
  sectorSvgPath,
  sineLineScreenPoints,
  pitchfanFanSegments,
  pitchforkTineSegments,
  fibSpeedFanSegments,
  fibTimezoneScreenLineXs,
  fibTimeScreenLineXs,
  trendBasedFibTimeScreenLineXs,
  trendAngleDegrees,
  isFreehandDrawTool,
  ONE_CLICK_DRAW_KINDS,
  THREE_CLICK_DRAW_KINDS,
} = await import("./drawings.ts");

const {
  encodeChannelVariant,
  encodePitchforkVariant,
  encodeFibTimeVariant,
  flatTopChannelRails,
  disjointChannelRails,
  regressionLineChartPoints,
} = await import("./channelTools.ts");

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
assert.ok(
  hitTestDrawing("polyline", abcdVerts[0], abcdVerts[3], 40, 40, abcdVerts, abcdText),
);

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

const fcVerts = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 50, y: 50 },
];
const fcOff = parallelChannelOffset(fcVerts[0], fcVerts[1], fcVerts[2]);
const fcMid = fibChannelRailPoint(fcVerts[0], fcVerts[1], fcOff, 0.5, "a");
assert.equal(fcMid.y, 25);
assert.ok(hitTestDrawing("fibChannel", fcVerts[0], fcVerts[1], 50, 25, fcVerts));

const pfVerts = [
  { x: 0, y: 100 },
  { x: 100, y: 100 },
  { x: 50, y: 40 },
];
const pf = pitchforkTineSegments(pfVerts[0], pfVerts[1], pfVerts[2]);
assert.ok(Math.abs(pf.median[0].y - pf.median[1].y) > 1000);
assert.ok(hitTestDrawing("pitchfork", pfVerts[0], pfVerts[1], 50, 70, pfVerts));

const fcCenter = { x: 50, y: 50 };
const fcEdge = { x: 100, y: 50 };
assert.equal(fibCirclesMaxRadius(fcCenter, fcEdge), 50);
assert.ok(hitTestDrawing("fibCircles", fcCenter, fcEdge, 100, 50));
assert.ok(!hitTestDrawing("fibCircles", fcCenter, fcEdge, 200, 200));

const wedgeApex = { x: 40, y: 80 };
const wedgeEdge = { x: 120, y: 40 };
assert.equal(fibWedgeSegments(wedgeApex, wedgeEdge).length, 7);
assert.ok(hitTestDrawing("fibWedge", wedgeApex, wedgeEdge, 80, 55));

const spiral = fibSpiralScreenPoints(fcCenter, fcEdge, 16);
assert.ok(spiral.length >= 10);
assert.ok(hitTestDrawing("fibSpiral", fcCenter, fcEdge, spiral[8].x, spiral[8].y));

const sine = sineLineScreenPoints({ x: 0, y: 50 }, { x: 160, y: 50 }, 20);
assert.ok(sine.length >= 10);
assert.ok(hitTestDrawing("sineLine", { x: 0, y: 50 }, { x: 160, y: 50 }, sine[5].x, sine[5].y));

const sectorPath = sectorSvgPath({ x: 50, y: 50 }, { x: 100, y: 30 });
assert.ok(sectorPath.startsWith("M "));
assert.ok(hitTestDrawing("sector", { x: 50, y: 50 }, { x: 100, y: 30 }, 75, 45));
assert.equal(drawingLabel("highlight"), "Highlighter");
assert.ok(
  hitTestDrawing(
    "highlight",
    { x: 0, y: 50 },
    { x: 100, y: 50 },
    50,
    52,
    [
      { x: 0, y: 50 },
      { x: 50, y: 55 },
      { x: 100, y: 50 },
    ],
  ),
);

const speedArcs = fibSpeedArcsSvgPaths(fcCenter, fcEdge);
assert.ok(speedArcs.length >= 6);
assert.ok(hitTestDrawing("fibSpeedArcs", fcCenter, fcEdge, 85, 55));
assert.equal(drawingLabel("fibSpeedArcs"), "Fib Speed Resistance Arcs");

const cyclicVerts = [
  { x: 40, y: 60 },
  { x: 100, y: 100 },
];
const cyclicText = encodePatternDrawingText("cyclicLines");
assert.equal(drawingLabel("polyline", cyclicText), "Cyclic Lines");
assert.ok(cyclicLinesScreenLineYs(cyclicVerts[0], cyclicVerts[1]).length > 5);
assert.ok(
  hitTestDrawing("polyline", cyclicVerts[0], cyclicVerts[1], 50, 100, cyclicVerts, cyclicText),
);

const fanVerts = [
  { x: 0, y: 100 },
  { x: 100, y: 100 },
  { x: 50, y: 20 },
];
const fans = pitchfanFanSegments(fanVerts[0], fanVerts[1], fanVerts[2]);
assert.equal(fans.length, 7);
assert.ok(hitTestDrawing("pitchfan", fanVerts[0], fanVerts[1], 50, 80, fanVerts));

const speedFans = fibSpeedFanSegments({ x: 20, y: 100 }, { x: 80, y: 40 });
assert.equal(speedFans.length, 7);
assert.ok(hitTestDrawing("fibSpeed", { x: 20, y: 100 }, { x: 80, y: 40 }, 50, 70));

const ftzXs = fibTimezoneScreenLineXs({ x: 40, y: 50 }, { x: 120, y: 80 });
assert.ok(ftzXs.length > 10);
assert.ok(hitTestDrawing("fibTimezone", { x: 40, y: 50 }, { x: 120, y: 80 }, 120, 200));

assert.equal(trendAngleDegrees({ x: 0, y: 100 }, { x: 100, y: 0 }), 45);
assert.ok(hitTestDrawing("trendAngle", { x: 0, y: 50 }, { x: 100, y: 50 }, 50, 52));
assert.ok(hitTestDrawing("info", { x: 0, y: 50 }, { x: 100, y: 80 }, 50, 65));
assert.equal(drawingLabel("info"), "Info Line");
assert.equal(drawingLabel("trendAngle"), "Trend Angle");
assert.equal(drawingLabel("fibSpeed"), "Fib Speed Resistance Fan");
assert.equal(drawingLabel("fibTimezone"), "Fib Time Zone");

const disjointTag = encodeChannelVariant("disjoint");
const disjointVerts = [
  { x: 0, y: 10 },
  { x: 80, y: 10 },
  { x: 20, y: 60 },
  { x: 90, y: 55 },
];
assert.ok(disjointChannelRails(disjointVerts));
assert.ok(
  hitTestDrawing("parallel", disjointVerts[0], disjointVerts[3], 40, 10, disjointVerts, disjointTag),
);
assert.equal(drawingLabel("parallel", disjointTag), "Disjoint Channel");

const flatTag = encodeChannelVariant("flatTop");
const flatRails = flatTopChannelRails(
  { x: 0, y: 20 },
  { x: 100, y: 80 },
  { x: 50, y: 10 },
);
assert.equal(flatRails[1][0].y, 10);
assert.equal(flatRails[1][1].y, 10);
assert.ok(
  hitTestDrawing(
    "parallel",
    { x: 0, y: 20 },
    { x: 100, y: 80 },
    50,
    10,
    [
      { x: 0, y: 20 },
      { x: 100, y: 80 },
      { x: 50, y: 10 },
    ],
    flatTag,
  ),
);

const schiffTag = encodePitchforkVariant("schiff");
const schiffTines = pitchforkTineSegments(pfVerts[0], pfVerts[1], pfVerts[2], "schiff");
assert.ok(schiffTines.median[0].x !== pfVerts[0].x || schiffTines.median[0].y !== pfVerts[2].y);
assert.ok(hitTestDrawing("pitchfork", pfVerts[0], pfVerts[1], 50, 70, pfVerts, schiffTag));
assert.equal(drawingLabel("pitchfork", schiffTag), "Schiff Pitchfork");

const insideTag = encodePitchforkVariant("insidePitchfork");
const insideTines = pitchforkTineSegments(pfVerts[0], pfVerts[1], pfVerts[2], "inside");
assert.ok(Math.hypot(insideTines.upper[1].x - insideTines.upper[0].x) < 200);
assert.ok(hitTestDrawing("pitchfork", pfVerts[0], pfVerts[1], 50, 95, pfVerts, insideTag));

const trendFtTag = encodeFibTimeVariant("fibTrendTime");
const tbXs = trendBasedFibTimeScreenLineXs({ x: 0, y: 0 }, { x: 100, y: 0 });
assert.ok(tbXs.length > 5);
assert.ok(tbXs.some((x) => Math.abs(x - 61.8) < 2));
assert.equal(drawingLabel("fibTimezone", trendFtTag), "Trend-Based Fib Time");

const regBars = [
  { time: 100, close: 10 },
  { time: 101, close: 12 },
  { time: 102, close: 14 },
  { time: 103, close: 16 },
];
const regPts = regressionLineChartPoints(regBars, 100, 103);
assert.ok(regPts);
assert.ok(regPts.b.price > regPts.a.price);
assert.equal(drawingLabel("parallel", encodeChannelVariant("regres")), "Regression Trend");

const fa = { time: 1, price: 100 };
const fb = { time: 2, price: 200 };
const fc = { time: 3, price: 150 };
assert.equal(fibExtensionPrice(fa, fb, fc, 0), 150);
assert.equal(fibExtensionPrice(fa, fb, fc, 1), 250);
assert.equal(fibExtensionPrice(fa, fb, fc, 1.618), 150 + 100 * 1.618);

const extVerts = [
  { x: 10, y: 100 },
  { x: 30, y: 50 },
  { x: 50, y: 80 },
];
assert.ok(hitTestDrawing("fibExt", extVerts[0], extVerts[2], 20, 74, extVerts));
assert.ok(!hitTestDrawing("fibExt", extVerts[0], extVerts[2], 200, 200, extVerts));

const sample = [
  {
    id: "a",
    kind: "trend",
    a: { time: 1, price: 1 },
    b: { time: 2, price: 2 },
    color: "#fff",
  },
  {
    id: "b",
    kind: "horz",
    a: { time: 1, price: 3 },
    b: { time: 2, price: 3 },
    color: "#fff",
  },
];
assert.equal(
  pickDrawingAt(sample, 50, 48, (d) =>
    d.id === "b"
      ? { a: { x: 0, y: 50 }, b: { x: 100, y: 50 } }
      : { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } },
  ),
  "b",
);
const shifted = offsetDrawing(sample[0], 10, 0.5);
assert.equal(shifted.a.time, 11);
assert.equal(shifted.b.price, 2.5);

const many = Array.from({ length: 210 }, (_, i) => ({
  id: `m${i}`,
  kind: "horz",
  a: { time: i, price: i },
  b: { time: i + 1, price: i },
  color: "#fff",
}));
assert.equal(
  pickDrawingAt(many, 55, 110, (d) => {
    const n = Number(d.id.slice(1));
    const y = n * 30 + 50;
    return { a: { x: 0, y }, b: { x: 200, y } };
  }),
  "m2",
);

const {
  encodePositionMeta,
  parsePositionMeta,
  positionRewardScreenY,
  clampPositionR,
} = await import("./positionTools.ts");
assert.equal(parsePositionMeta(undefined).r, 1);
assert.equal(parsePositionMeta("@lena:pos:r=2.5").r, 2.5);
assert.equal(parsePositionMeta("Forecast@r=3").tag, "Forecast");
assert.equal(encodePositionMeta({ r: 2 }), "@lena:pos:r=2");
assert.equal(positionRewardScreenY(100, 120, 2), 60);
assert.equal(clampPositionR(0), 0.25);

const {
  encodeFreehandStroke,
  parseFreehandStroke,
  defaultFreehandStrokeForTool,
} = await import("./freehandStroke.ts");
assert.ok(isFreehandDrawTool("brush"));
assert.ok(isFreehandDrawTool("highlighter"));
const brush = defaultFreehandStrokeForTool("brush");
assert.equal(brush.kind, "brush");
assert.equal(parseFreehandStroke(encodeFreehandStroke(brush)).width, brush.width);

console.log("drawingsSmoke: OK");