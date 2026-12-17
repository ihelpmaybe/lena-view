/**
 * Geometry / channel / pitchfork / spatial-index assertions invoked by drawingsSmoke.mjs.
 */
import assert from "node:assert/strict";
import {
  cyclicLinesScreenLineYs,
  drawingLabel,
  fibChannelRailPoint,
  fibCirclesMaxRadius,
  fibExtensionPrice,
  fibSpeedArcsSvgPaths,
  fibSpeedFanSegments,
  fibSpiralScreenPoints,
  fibTimezoneScreenLineXs,
  fibWedgeSegments,
  hitTestDrawing,
  isFreehandDrawTool,
  offsetDrawing,
  parallelChannelOffset,
  pickDrawingAt,
  pitchfanFanSegments,
  pitchforkTineSegments,
  sectorSvgPath,
  sineLineScreenPoints,
  trendAngleDegrees,
  trendBasedFibTimeScreenLineXs,
} from "./drawings.ts";
import { encodePatternDrawingText } from "./patternTools.ts";
import {
  disjointChannelRails,
  encodeChannelVariant,
  encodeFibTimeVariant,
  encodePitchforkVariant,
  flatTopChannelRails,
  regressionLineChartPoints,
} from "./channelTools.ts";
import {
  clampPositionR,
  encodePositionMeta,
  parsePositionMeta,
  positionRewardScreenY,
} from "./positionTools.ts";
import {
  defaultFreehandStrokeForTool,
  encodeFreehandStroke,
  parseFreehandStroke,
} from "./freehandStroke.ts";

export function runDrawingGeoSmokes() {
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
    hitTestDrawing("highlight", { x: 0, y: 50 }, { x: 100, y: 50 }, 50, 52, [
      { x: 0, y: 50 },
      { x: 50, y: 55 },
      { x: 100, y: 50 },
    ]),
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
  assert.equal(pitchfanFanSegments(fanVerts[0], fanVerts[1], fanVerts[2]).length, 7);
  assert.ok(hitTestDrawing("pitchfan", fanVerts[0], fanVerts[1], 50, 80, fanVerts));

  assert.equal(fibSpeedFanSegments({ x: 20, y: 100 }, { x: 80, y: 40 }).length, 7);
  assert.ok(hitTestDrawing("fibSpeed", { x: 20, y: 100 }, { x: 80, y: 40 }, 50, 70));

  assert.ok(fibTimezoneScreenLineXs({ x: 40, y: 50 }, { x: 120, y: 80 }).length > 10);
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
  const flatRails = flatTopChannelRails({ x: 0, y: 20 }, { x: 100, y: 80 }, { x: 50, y: 10 });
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
    { time: 1_700_000_000, close: 10 },
    { time: 1_700_000_001, close: 12 },
    { time: 1_700_000_002, close: 14 },
    { time: 1_700_000_003, close: 16 },
  ];
  const regPts = regressionLineChartPoints(regBars, 1_700_000_000, 1_700_000_003);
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
    { id: "a", kind: "trend", a: { time: 1, price: 1 }, b: { time: 2, price: 2 }, color: "#fff" },
    { id: "b", kind: "horz", a: { time: 1, price: 3 }, b: { time: 2, price: 3 }, color: "#fff" },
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
  many.push({
    id: "vfar",
    kind: "vert",
    a: { time: 300, price: 10 },
    b: { time: 300, price: 20 },
    color: "#fff",
  });
  assert.equal(
    pickDrawingAt(many, 55, 110, (d) => {
      if (d.id === "vfar") return { a: { x: 420, y: 10 }, b: { x: 420, y: 20 } };
      const n = Number(d.id.slice(1));
      const y = n * 30 + 50;
      return { a: { x: 0, y }, b: { x: 200, y } };
    }),
    "m2",
  );
  assert.equal(
    pickDrawingAt(many, 420, 480, (d) => {
      if (d.id === "vfar") return { a: { x: 420, y: 10 }, b: { x: 420, y: 20 } };
      const n = Number(d.id.slice(1));
      const y = n * 30 + 50;
      return { a: { x: 0, y }, b: { x: 200, y } };
    }),
    "vfar",
  );
  assert.equal(
    pickDrawingAt(
      [{ ...sample[1], hidden: true }, sample[0]],
      50,
      48,
      (d) =>
        d.id === "b"
          ? { a: { x: 0, y: 50 }, b: { x: 100, y: 50 } }
          : { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } },
    ),
    null,
  );
  assert.equal(hitTestDrawing("triangle", { x: 50, y: 50 }, { x: 50, y: 50 }, 500, 500), false);
  assert.equal(hitTestDrawing("triangle", { x: 50, y: 50 }, { x: 50, y: 50 }, 52, 52), true);
  assert.equal(hitTestDrawing("rotatedRect", { x: 50, y: 50 }, { x: 50, y: 50 }, 500, 500), false);
  assert.equal(hitTestDrawing("rotatedRect", { x: 50, y: 50 }, { x: 50, y: 50 }, 52, 52), true);

  assert.equal(parsePositionMeta(undefined).r, 1);
  assert.equal(parsePositionMeta("@lena:pos:r=2.5").r, 2.5);
  assert.equal(parsePositionMeta("Forecast@r=3").tag, "Forecast");
  assert.equal(encodePositionMeta({ r: 2 }), "@lena:pos:r=2");
  assert.equal(positionRewardScreenY(100, 120, 2), 60);
  assert.equal(clampPositionR(0), 0.25);

  assert.ok(isFreehandDrawTool("brush"));
  assert.ok(isFreehandDrawTool("highlighter"));
  const brush = defaultFreehandStrokeForTool("brush");
  assert.equal(brush.kind, "brush");
  assert.equal(parseFreehandStroke(encodeFreehandStroke(brush)).width, brush.width);
}
