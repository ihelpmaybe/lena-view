#!/usr/bin/env node
/**
 * Node smoke: compare % line math + fixture on disk (no browser).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  applyComparePriceScale,
  comparePercentLineData,
  alignCompareBarsToMain,
} from "./compareSeries.ts";
import { symbolColor } from "../lib/symbolColor.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const main = [
  { time: 100, open: 1, high: 1, low: 1, close: 10, volume: 1 },
  { time: 200, open: 1, high: 1, low: 1, close: 10, volume: 1 },
];
const cmp = [
  { time: 50, open: 1, high: 1, low: 1, close: 100, volume: 1 },
  { time: 150, open: 1, high: 1, low: 1, close: 110, volume: 1 },
];

const pts = comparePercentLineData(main, cmp);
assert.equal(pts.length, 2);
assert.equal(pts[0].time, 100);
assert.equal(pts[0].value, 0);
assert.ok(Math.abs(pts[1].value - 10) < 1e-9, "second point +10%");

const trimmed = alignCompareBarsToMain(1, [cmp, cmp]);
assert.equal(trimmed[0].length, 1);
assert.equal(trimmed[0][0].close, 110);

const fixturePath = path.join(ROOT, "fixtures/ohlc/BTCUSD-1H.json");
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
assert.equal(fixture.symbol, "BTCUSD");
assert.ok(fixture.bars.length > 50, "fixture BTCUSD-1H on disk");

assert.equal(symbolColor("ETHUSD", "compare"), symbolColor("ETHUSD", "compare"));
assert.notEqual(symbolColor("ETHUSD", "compare"), symbolColor("BTCUSD", "compare"));

const legend = fs.readFileSync(path.join(ROOT, "src/components/IndicatorLegend.tsx"), "utf8");
assert.match(legend, /compareSymbols\.map/);
assert.match(legend, /legend-compare/);

const canvas = fs.readFileSync(path.join(ROOT, "src/components/ChartCanvas.tsx"), "utf8");
assert.match(canvas, /compareSymbols=\{isPrimary \? desk\.compare/);

const picker = fs.readFileSync(path.join(ROOT, "src/components/CompareSymbolPickerModal.tsx"), "utf8");
assert.match(picker, /toggleCompareSymbol/);

const rebuild = fs.readFileSync(path.join(ROOT, "src/chart/rebuildSeries.ts"), "utf8");
assert.match(rebuild, /applyComparePriceScale/);
assert.match(rebuild, /symbolColor\(sym, "compare"\)/);

assert.equal(typeof applyComparePriceScale, "function");

const watch = fs.readFileSync(path.join(ROOT, "src/components/panels/WatchlistPanel.tsx"), "utf8");
assert.match(watch, /setCompareDragData/);
assert.match(watch, /draggable/);

const stage = fs.readFileSync(path.join(ROOT, "src/components/ChartStage.tsx"), "utf8");
assert.match(stage, /chart-stage is-dual/);
assert.match(stage, /addCompareSymbol/);
assert.match(stage, /readCompareDragSymbol/);

const deskHook =
  fs.readFileSync(path.join(ROOT, "src/hooks/useDeskState.ts"), "utf8") +
  "\n" +
  fs.readFileSync(path.join(ROOT, "src/hooks/useDeskCompare.ts"), "utf8") +
  "\n" +
  fs.readFileSync(path.join(ROOT, "src/hooks/useDeskLayout.ts"), "utf8");
assert.match(deskHook, /addCompareSymbol/);
assert.match(deskHook, /chartLayout/);

console.log("compareSeriesSmoke: OK");