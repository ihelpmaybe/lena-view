#!/usr/bin/env node
/**
 * Node smoke: RSI/MACD async bridge (main-thread fallback when Worker is absent).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fixturePath = path.join(ROOT, "fixtures", "ohlc", "BTCUSD-1H.json");
const raw = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const bars = raw.bars;

const { computeRsiAsync, computeMacdAsync, indicatorWorkerUsesMainThreadOnly } = await import(
  "./indicatorCalcBridge.ts"
);
const { rsi, macd } = await import("./indicators.ts");

assert.equal(indicatorWorkerUsesMainThreadOnly(), true, "node must use main-thread fallback");

const rsiAsync = await computeRsiAsync(bars, 14);
const rsiMain = rsi(bars, 14);
assert.equal(rsiAsync.length, rsiMain.length);
assert.equal(rsiAsync[rsiAsync.length - 1]?.value, rsiMain[rsiMain.length - 1]?.value);

const macdAsync = await computeMacdAsync(bars, 12, 26, 9);
const macdMain = macd(bars, 12, 26, 9);
assert.equal(macdAsync.macd.length, macdMain.macd.length);
assert.equal(
  macdAsync.hist[macdAsync.hist.length - 1]?.value,
  macdMain.hist[macdMain.hist.length - 1]?.value,
);

console.log(
  `indicatorCalcBridgeSmoke: rsi=${rsiAsync.length} macd=${macdAsync.macd.length} mainThreadOnly=1`,
);