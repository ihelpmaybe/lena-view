#!/usr/bin/env node
/**
 * Logic-only golden eval — RSI / MACD / bar seed math.
 * Pass: current formulas match locked expectations.
 * Fail intentionally with --break to prove the gate is live.
 * Open failures upsert into bots/queue.json as evalGolden:eval:* checks.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  markPass,
  readQueue,
  upsertFinding,
  writeQueue,
} from "./queue-lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BOT = "evalGolden";
const wantBreak = process.argv.includes("--break");

const EVAL_CHECKS = [
  "eval:bars-shape",
  "eval:rsi-range",
  "eval:macd-length",
  "eval:golden-fingerprint",
];

function recordFail(check, detail) {
  const q = readQueue();
  upsertFinding(q, {
    bot: BOT,
    check,
    detail,
    severity: "high",
  });
  q.bots.evalGolden = {
    status: "fail",
    lastRun: new Date().toISOString(),
    found: (q.items || []).filter((i) => i.bot === BOT && i.status === "open").length,
    ok: 0,
  };
  writeQueue(q);
  console.error(`FAIL: ${detail}`);
  process.exit(1);
}

function assert(cond, check, msg) {
  if (!cond) recordFail(check, msg);
}

function hash(n) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function generateBars(seedPrice, count, stepSec, salt = 0) {
  const aligned = 1_700_000_000 - (1_700_000_000 % Math.max(stepSec, 1));
  const bars = [];
  let price = seedPrice * (0.92 + hash(salt + 1) * 0.16);
  const volScale = Math.min(0.04, 0.004 + Math.log10(stepSec + 10) * 0.006);
  for (let i = count; i >= 0; i--) {
    const t = aligned - i * stepSec;
    const drift = (hash(i + salt + seedPrice) - 0.48) * price * volScale;
    const shock = (hash(i * 7.1 + salt) - 0.5) * price * volScale * 1.4;
    const open = price;
    const close = Math.max(seedPrice * 0.02, open + drift + shock);
    const wick = Math.abs(shock) * (0.5 + hash(i * 3.3 + salt));
    bars.push({
      time: t,
      open,
      high: Math.max(open, close) + wick,
      low: Math.min(open, close) - wick * 0.6,
      close,
      volume: 1000,
    });
    price = close;
  }
  return bars;
}

function ema(bars, period) {
  const k = 2 / (period + 1);
  const out = [];
  let prev = bars[0]?.close ?? 0;
  bars.forEach((b, i) => {
    const v = i === 0 ? b.close : b.close * k + prev * (1 - k);
    prev = v;
    if (i >= period - 1) out.push({ time: b.time, value: v });
  });
  return out;
}

function rsi(bars, period = 14) {
  const out = [];
  if (bars.length < period + 1) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const d = bars[i].close - bars[i - 1].close;
    if (d >= 0) avgGain += d;
    else avgLoss -= d;
  }
  avgGain /= period;
  avgLoss /= period;
  out.push({
    time: bars[period].time,
    value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
  });
  for (let i = period + 1; i < bars.length; i++) {
    const d = bars[i].close - bars[i - 1].close;
    const gain = d > 0 ? d : 0;
    const loss = d < 0 ? -d : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out.push({
      time: bars[i].time,
      value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
    });
  }
  return out;
}

function macd(bars, fast = 12, slow = 26, signal = 9) {
  const eFast = ema(bars, fast);
  const eSlow = ema(bars, slow);
  const byTime = new Map(eFast.map((x) => [x.time, x.value]));
  const line = [];
  for (const s of eSlow) {
    const f = byTime.get(s.time);
    if (f == null) continue;
    line.push({ time: s.time, value: f - s.value });
  }
  const fakeBars = line.map((x) => ({
    time: x.time,
    open: x.value,
    high: x.value,
    low: x.value,
    close: x.value,
    volume: 0,
  }));
  const sig = ema(fakeBars, signal);
  return { macd: line, signal: sig };
}

const bars = generateBars(42000, 120, 3600, 7);
assert(bars.length === 121, "eval:bars-shape", `expected 121 bars, got ${bars.length}`);
assert(bars.every((b) => b.high >= b.low), "eval:bars-shape", "high < low");
assert(
  bars.every((b, i) => i === 0 || b.time > bars[i - 1].time),
  "eval:bars-shape",
  "times not ascending",
);

const r = rsi(bars, 14);
assert(r.length > 50, "eval:rsi-range", "RSI too short");
const lastRsi = r[r.length - 1].value;
assert(
  lastRsi >= 0 && lastRsi <= 100,
  "eval:rsi-range",
  `RSI out of range: ${lastRsi}`,
);

const m = macd(bars);
assert(
  m.macd.length > 20 && m.signal.length > 5,
  "eval:macd-length",
  "MACD too short",
);

const golden = {
  bar0Close: bars[0].close,
  rsiLast: Number(lastRsi.toFixed(8)),
  macdLast: Number(m.macd[m.macd.length - 1].value.toFixed(8)),
};

const goldenPath = path.join(ROOT, "fixtures", "eval", "golden.json");
fs.mkdirSync(path.dirname(goldenPath), { recursive: true });

if (!fs.existsSync(goldenPath)) {
  fs.writeFileSync(goldenPath, `${JSON.stringify(golden, null, 2)}\n`);
  console.log("wrote fixtures/eval/golden.json (first run)");
}

const locked = JSON.parse(fs.readFileSync(goldenPath, "utf8"));
const cmp = wantBreak ? { ...golden, rsiLast: golden.rsiLast + 1 } : golden;

assert(
  Math.abs(cmp.bar0Close - locked.bar0Close) < 1e-9,
  "eval:golden-fingerprint",
  `bar0Close drift ${cmp.bar0Close} vs ${locked.bar0Close}`,
);
assert(
  Math.abs(cmp.rsiLast - locked.rsiLast) < 1e-6,
  "eval:golden-fingerprint",
  `rsiLast drift ${cmp.rsiLast} vs ${locked.rsiLast}`,
);
assert(
  Math.abs(cmp.macdLast - locked.macdLast) < 1e-6,
  "eval:golden-fingerprint",
  `macdLast drift ${cmp.macdLast} vs ${locked.macdLast}`,
);

const indPath = path.join(ROOT, "src", "lib", "indicators.ts");
assert(fs.existsSync(indPath), "eval:bars-shape", "src/lib/indicators.ts missing");

const q = readQueue();
for (const check of EVAL_CHECKS) {
  markPass(q, BOT, check);
}
q.bots.evalGolden = {
  status: wantBreak ? "fail" : "pass",
  lastRun: new Date().toISOString(),
  found: 0,
  ok: EVAL_CHECKS.length,
};
writeQueue(q);

if (wantBreak) {
  console.error("unexpected: --break should have failed earlier");
  process.exit(1);
}

console.log("PASS eval-golden (RSI/MACD/bars match fixtures/eval/golden.json)");
process.exit(0);