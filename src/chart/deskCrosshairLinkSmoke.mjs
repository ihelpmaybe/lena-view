#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { closePriceAtTime } from "../lib/deskCrosshairLink.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const bars = [
  { time: 100, open: 1, high: 2, low: 1, close: 10, volume: 1 },
  { time: 200, open: 1, high: 2, low: 1, close: 20, volume: 1 },
];
assert.equal(closePriceAtTime(bars, 200), 20);
assert.equal(closePriceAtTime(bars, 150), 10);

const desk =
  fs.readFileSync(path.join(ROOT, "src/hooks/useDeskState.ts"), "utf8") +
  "\n" +
  fs.readFileSync(path.join(ROOT, "src/hooks/useDeskLayout.ts"), "utf8");
assert.match(desk, /linkedCrosshair/);
assert.match(desk, /publishLinkedCrosshair/);

const canvas = fs.readFileSync(path.join(ROOT, "src/components/ChartCanvas.tsx"), "utf8");
assert.match(canvas, /linkedCrosshair=\{linkCrosshair/);
assert.match(canvas, /paneId=\{paneId\}/);

const chart =
  fs.readFileSync(path.join(ROOT, "src/chart/LenaChart.tsx"), "utf8") +
  "\n" +
  fs.readFileSync(path.join(ROOT, "src/chart/lenaChartOptionsSync.ts"), "utf8");
assert.match(chart, /setCrosshairPosition/);
assert.match(chart, /onPublishLinkedCrosshair/);

const docs = fs.readFileSync(path.join(ROOT, "docs/desk-layout-crosshair.md"), "utf8");
assert.match(docs, /2×2/);

console.log("deskCrosshairLinkSmoke: OK");