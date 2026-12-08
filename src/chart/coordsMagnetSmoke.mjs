#!/usr/bin/env node
/**
 * Pure helpers for OHLC magnet (no chart instance).
 * Run: node src/chart/coordsMagnetSmoke.mjs
 */
const { nearestBarByTime, nearestOhlcPrice } = await import("./coords.ts");

const bars = [
  { time: 1000, open: 10, high: 12, low: 9, close: 11 },
  { time: 2000, open: 11, high: 13, low: 10, close: 12 },
  { time: 3000, open: 12, high: 14, low: 11, close: 13 },
];

const mid = nearestBarByTime(bars, 2100);
if (!mid || mid.time !== 2000) {
  console.error("nearestBarByTime failed", mid);
  process.exit(1);
}

const ohlc = nearestOhlcPrice(bars[1], 12.4);
if (ohlc !== 12) {
  console.error("nearestOhlcPrice expected close 12, got", ohlc);
  process.exit(1);
}

const lowSnap = nearestOhlcPrice(bars[1], 10.2);
if (lowSnap !== 10) {
  console.error("nearestOhlcPrice expected low 10, got", lowSnap);
  process.exit(1);
}

console.log("coordsMagnetSmoke: OK");