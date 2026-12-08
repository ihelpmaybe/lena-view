#!/usr/bin/env node
/**
 * Smoker Logic — crawls data/indicator math + module files (no browser).
 */
import fs from "node:fs";
import path from "node:path";
import {
  ROOT,
  exitIfBlockingHighs,
  exitIfKnownFailFixture,
  markPass,
  readQueue,
  upsertFinding,
  writeQueue,
} from "./queue-lib.mjs";

const BOT = "smokerLogic";

function hash(n) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function intervalToSeconds(id) {
  const map = {
    "1m": 60,
    "5m": 300,
    "1H": 3600,
    "4H": 14400,
    "1D": 86400,
    "1W": 604800,
  };
  return map[id] ?? 3600;
}

function barsForInterval(interval) {
  const stepSec = intervalToSeconds(interval);
  if (stepSec <= 60) return { count: 800, stepSec };
  if (stepSec <= 3600) return { count: 600, stepSec };
  if (stepSec <= 86400) return { count: 420, stepSec };
  return { count: 260, stepSec };
}

function seriesSeed(symbol, interval, seedPrice) {
  let h = seedPrice * 1000;
  for (let i = 0; i < symbol.length; i++) h += symbol.charCodeAt(i) * (i + 3);
  for (let i = 0; i < interval.length; i++) h += interval.charCodeAt(i) * (i + 11);
  return h;
}

function generateBars(seedPrice, count, stepSec, salt = 0) {
  const now = Math.floor(Date.now() / 1000);
  const aligned = now - (now % Math.max(stepSec, 1));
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
  for (let i = period; i < bars.length; i++) {
    if (i > period) {
      const d = bars[i].close - bars[i - 1].close;
      avgGain = (avgGain * (period - 1) + (d > 0 ? d : 0)) / period;
      avgLoss = (avgLoss * (period - 1) + (d < 0 ? -d : 0)) / period;
    }
    out.push({
      time: bars[i].time,
      value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
    });
  }
  return out;
}

function assert(cond, check, detail, severity = "high") {
  return { ok: !!cond, check, detail, severity };
}

async function main() {
  exitIfKnownFailFixture(BOT);
  const q = readQueue();
  q.bots.smokerLogic = {
    status: "running",
    lastRun: new Date().toISOString(),
    found: 0,
    ok: 0,
  };
  writeQueue(q);

  const results = [];
  const m = barsForInterval("1m");
  const d = barsForInterval("1D");
  const s1 = generateBars(100, m.count, m.stepSec, seriesSeed("BTC", "1m", 100));
  const s2 = generateBars(100, d.count, d.stepSec, seriesSeed("BTC", "1D", 100));
  results.push(
    assert(
      m.stepSec !== d.stepSec && s1[0].close !== s2[0].close,
      "interval-series-diverge",
      `1m step=${m.stepSec}; 1D step=${d.stepSec}`,
    ),
  );

  for (const id of ["1m", "5m", "1H", "4H", "1D", "1W"]) {
    const cfg = barsForInterval(id);
    const bars = generateBars(50, Math.min(80, cfg.count), cfg.stepSec, seriesSeed("T", id, 50));
    results.push(assert(bars.length > 10, `bars-${id}`, `n=${bars.length}`, "med"));
  }

  const sample = generateBars(200, 200, 3600, 1);
  const e = ema(sample, 21);
  const r = rsi(sample, 14);
  results.push(assert(e.length > 50, "ind-ema", `n=${e.length}`));
  results.push(assert(r.length > 50, "ind-rsi", `n=${r.length}`));
  results.push(assert(intervalToSeconds("1H") === 3600, "interval-map-1H", "ok"));

  for (const rel of [
    "src/chart/LenaChart.tsx",
    "src/chart/index.ts",
    "src/index.ts",
    "src/components/ChartCanvas.tsx",
    "bots/smoke-server.mjs",
  ]) {
    results.push(assert(fs.existsSync(path.join(ROOT, rel)), `file-${path.basename(rel)}`, rel, "high"));
  }

  // package exports
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  results.push(assert(!!pkg.exports?.["."], "pkg-exports", "exports.main present"));

  let found = 0;
  let ok = 0;
  for (const r of results) {
    if (r.ok) {
      ok++;
      markPass(q, BOT, r.check);
    } else {
      found++;
      upsertFinding(q, {
        bot: BOT,
        check: r.check,
        detail: r.detail,
        severity: r.severity,
      });
    }
  }

  q.bots.smokerLogic = {
    status: found ? "fail" : "pass",
    lastRun: new Date().toISOString(),
    found,
    ok,
  };
  writeQueue(q);
  const policyCode = exitIfBlockingHighs(q, { bot: BOT, label: "smokerLogic" });
  console.log(`smokerLogic: ${ok} ok, ${found} findings`);
  process.exit(found || policyCode ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
