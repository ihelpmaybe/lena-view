import assert from "node:assert/strict";
import { aroon, linearRegressionChannel } from "../src/lib/indicatorsRegressionAroon.ts";
import { isMarketOpen, marketSessionKey } from "../src/lib/marketCalendar.ts";

const bars = Array.from({ length: 20 }, (_, i) => ({
  time: 1_700_000_000 + i * 3600,
  open: 100 + i * 2,
  high: 101 + i * 2,
  low: 99 + i * 2,
  close: 100 + i * 2,
  volume: 10,
}));

const channel = linearRegressionChannel(bars, 10, 2);
assert.equal(channel.mid.length, 10);
channel.mid.forEach((p, i) => {
  assert.ok(Math.abs(p.value - bars[i + 10].close) < 1e-8);
  assert.ok(Math.abs(channel.upper[i].value - p.value) < 1e-8);
});
assert.equal(linearRegressionChannel([], 10).mid.length, 0);

const trend = aroon(bars, 14);
assert.equal(trend.up.length, 6);
assert.equal(trend.up.at(-1).value, 100);
assert.equal(trend.down.at(-1).value, 0);
const falling = aroon(bars.map((b, i) => ({ ...b, high: 200 - i, low: 190 - i })), 14);
assert.equal(falling.up.at(-1).value, 0);
assert.equal(falling.down.at(-1).value, 100);

const t = (s) => Date.parse(s) / 1000;
assert.equal(isMarketOpen(t("2026-12-24T17:30:00Z"), "AAPL"), true);
assert.equal(isMarketOpen(t("2026-12-24T18:30:00Z"), "AAPL"), false);
assert.equal(isMarketOpen(t("2026-12-25T15:00:00Z"), "AAPL"), false);
assert.equal(isMarketOpen(t("2026-12-25T15:00:00Z"), "BTCUSD"), true);
assert.equal(isMarketOpen(t("2026-07-01T13:30:00Z"), "AAPL"), true);
assert.equal(isMarketOpen(t("2026-12-23T13:30:00Z"), "AAPL"), false);
assert.equal(isMarketOpen(t("2026-12-23T03:00:00Z"), "NKY"), false);

assert.equal(
  marketSessionKey(t("2026-12-23T23:00:00Z"), "AAPL"),
  marketSessionKey(t("2026-12-24T01:00:00Z"), "AAPL"),
);
assert.notEqual(
  marketSessionKey(t("2026-12-23T21:00:00Z"), "EURUSD"),
  marketSessionKey(t("2026-12-23T23:00:00Z"), "EURUSD"),
);
console.log("smoke-market-indicators: OK");
