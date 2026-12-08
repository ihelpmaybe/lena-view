#!/usr/bin/env node
/**
 * Node smoke: offline replay of HTTP BarFeed via fixtures/http/*.json
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { barsApiUrl } from "./httpFeed.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const {
  createRecordedHttpBarFeedFromFixtures,
  loadRecordedResponse,
  RECORDED_HTTP_DIR,
} = await import("./recordedHttpFeed.ts");

assert.ok(fs.existsSync(RECORDED_HTTP_DIR), "fixtures/http/ missing");
const files = fs.readdirSync(RECORDED_HTTP_DIR).filter((f) => f.endsWith(".json"));
assert.ok(files.length > 0, "no recorded HTTP fixtures");

const rec = loadRecordedResponse("BTCUSD", "1H");
assert.ok(rec, "BTCUSD-1H recording");
assert.equal(rec.status, 200);
assert.equal(
  rec.url,
  barsApiUrl("http://fixture.local", { symbol: "BTCUSD", interval: "1H" }),
);

const feed = createRecordedHttpBarFeedFromFixtures();
const bars = await feed({ symbol: "BTCUSD", interval: "1H" });
assert.ok(bars.length >= 60, `expected ≥60 bars, got ${bars.length}`);

const ranged = await feed({
  symbol: "BTCUSD",
  interval: "1H",
  from: bars[10].time,
  to: bars[20].time,
});
assert.equal(ranged.length, 11);

console.log(
  `recordedHttpFeedSmoke: files=${files.length} bars=${bars.length} ranged=${ranged.length}`,
);