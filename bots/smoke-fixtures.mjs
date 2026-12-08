#!/usr/bin/env node
/**
 * Unit smoke — `fixtures/ohlc/*.json` shape + registry key contract (no browser).
 * Run: npm run smoke:fixtures
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateFixtureDocument } from "../src/feeds/fixtureValidate.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE_DIR = path.join(ROOT, "fixtures", "ohlc");

function feedKey(symbol, interval) {
  return `${symbol.trim().toUpperCase()}|${interval}`;
}

function filterBarsByRange(bars, from, to) {
  if (from == null && to == null) return bars;
  return bars.filter((b) => {
    if (from != null && b.time < from) return false;
    if (to != null && b.time > to) return false;
    return true;
  });
}

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

function assert(cond, msg) {
  if (!cond) fail(msg);
}

const files = fs.readdirSync(FIXTURE_DIR).filter((f) => f.endsWith(".json"));
assert(files.length > 0, "no fixture JSON under fixtures/ohlc/");

const registryKeys = new Set();
let totalBars = 0;

for (const file of files) {
  const raw = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, file), "utf8"));
  const errs = validateFixtureDocument(raw);
  if (errs.length) fail(`${file}: ${errs.join("; ")}`);
  const key = feedKey(raw.symbol, raw.interval);
  assert(!registryKeys.has(key), `duplicate fixture key ${key} in ${file}`);
  registryKeys.add(key);
  totalBars += raw.bars.length;

  const feedBars = filterBarsByRange(raw.bars);
  assert(feedBars.length === raw.bars.length, `${file}: feed slice mismatch`);

  console.log(`ok file ${file} key=${key} n=${raw.bars.length}`);
}

assert(registryKeys.has("BTCUSD|1H"), "expected BTCUSD|1H fixture");

const btcPath = path.join(FIXTURE_DIR, "BTCUSD-1H.json");
const btc = JSON.parse(fs.readFileSync(btcPath, "utf8"));
assert(btc.bars.length === 60, `BTCUSD-1H expected 60 bars, got ${btc.bars.length}`);

const bars = filterBarsByRange(btc.bars);
const ranged = filterBarsByRange(bars, bars[10].time, bars[20].time);
assert(ranged.length === 11, `range filter expected 11 bars, got ${ranged.length}`);

console.log(`smoke-fixtures: ${files.length} files, ${totalBars} bars, fixtureFeed=60`);
process.exit(0);