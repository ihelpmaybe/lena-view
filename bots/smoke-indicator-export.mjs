import { exportIndicatorsCsv, indicatorValuesForCsv } from "../src/lib/indicatorExport.ts";

/** Minimal synthetic OHLC — avoid pulling ohlc.ts interval imports under strip-types. */
function fakeBars(n = 80) {
  const out = [];
  let t = 1_700_000_000;
  let c = 100;
  for (let i = 0; i < n; i++) {
    const o = c;
    const h = o + 2;
    const l = o - 2;
    c = o + ((i % 5) - 2) * 0.4;
    out.push({ time: t, open: o, high: h, low: l, close: c, volume: 1000 + i });
    t += 3600;
  }
  return out;
}

const bars = fakeBars(80);
const rsi = indicatorValuesForCsv(bars, {
  id: "1",
  name: "RSI",
  pane: "separate",
  period: 14,
});
if (!rsi || rsi.rows.length < 10) {
  console.error("expected RSI rows");
  process.exit(1);
}
const csv = exportIndicatorsCsv(bars, [
  { id: "1", name: "RSI", pane: "separate", period: 14 },
  { id: "2", name: "MACD", pane: "separate", period: 12, period2: 26, signalPeriod: 9 },
]);
if (!csv.includes("# RSI") || !csv.includes("# MACD") || !csv.includes("time,")) {
  console.error("csv shape");
  process.exit(1);
}
console.log("smoke-indicator-export: OK", rsi.rows.length, "rsi-rows");
