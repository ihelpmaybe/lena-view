#!/usr/bin/env node
/**
 * Smoker Tools — crawls tweet-pin math, tools catalog, and package surface (no browser).
 */
import fs from "node:fs";
import path from "node:path";
import {
  ROOT,
  markPass,
  readQueue,
  upsertFinding,
  writeQueue,
} from "./queue-lib.mjs";

const BOT = "smokerTools";

/** Mirror of src/lib/tweetTime snowflake (keep in sync). */
const TW_EPOCH_MS = 1288834974657n;
function snowflakeToUnixSec(id) {
  const n = BigInt(id);
  return Math.floor(Number((n >> 22n) + TW_EPOCH_MS) / 1000);
}

function report(q, ok, check, detail, severity = "high") {
  if (ok) markPass(q, BOT, check);
  else
    upsertFinding(q, {
      bot: BOT,
      check,
      detail,
      severity,
    });
  return ok;
}

function main() {
  const q = readQueue();
  q.bots.smokerTools = {
    status: "running",
    lastRun: new Date().toISOString(),
    found: 0,
    ok: 0,
  };
  writeQueue(q);

  let ok = 0;
  let fail = 0;
  const check = (pass, name, detail, sev) => {
    if (report(q, pass, name, detail, sev)) ok++;
    else fail++;
  };

  // Known tweet id → rough time window (snowflake layout is public)
  const sampleId = "1740000000000000000";
  const t = snowflakeToUnixSec(sampleId);
  check(t > 1_600_000_000 && t < 2_000_000_000, "snowflake-range", `t=${t}`);

  const tweetTimePath = path.join(ROOT, "src/lib/tweetTime.ts");
  check(fs.existsSync(tweetTimePath), "file-tweetTime", tweetTimePath);

  const catalogPath = path.join(ROOT, "src/data/tvToolsCatalog.ts");
  check(fs.existsSync(catalogPath), "file-tvToolsCatalog", catalogPath);
  if (fs.existsSync(catalogPath)) {
    const src = fs.readFileSync(catalogPath, "utf8");
    const entries = (src.match(/name:\s*"/g) || []).length;
    check(entries >= 90, "catalog-size", `entries≈${entries} (want ≥90)`);
    check(/tweetPin|Tweet \/ X pin/i.test(src), "catalog-tweet-pin", "Tweet pin in catalog");
  }

  const toolsPath = path.join(ROOT, "src/data/tools.ts");
  check(fs.existsSync(toolsPath), "file-tools", toolsPath);
  if (fs.existsSync(toolsPath)) {
    const src = fs.readFileSync(toolsPath, "utf8");
    check(/tweetPin/.test(src), "tools-tweetPin-id", "DrawToolId tweetPin");
  }

  const pack = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  check(pack.name === "lena-view", "package-name", pack.name);
  check(!!pack.exports?.["."], "package-exports-root", "exports['.']");
  check(!!pack.exports?.["./chart"], "package-exports-chart", "exports['./chart']");
  check(!!pack.exports?.["./styles.css"], "package-exports-css", "exports styles");

  const mustExist = [
    "src/chart/LenaChart.tsx",
    "src/chart/PriceScaleDock.tsx",
    "src/chart/chartDefaults.ts",
    "src/components/TweetPasteModal.tsx",
    "src/components/ToolsCatalogModal.tsx",
    "src/components/BotFleet.tsx",
  ];
  for (const rel of mustExist) {
    check(fs.existsSync(path.join(ROOT, rel)), `file-${path.basename(rel)}`, rel);
  }

  q.bots.smokerTools = {
    status: fail ? "fail" : "pass",
    lastRun: new Date().toISOString(),
    found: fail,
    ok,
  };
  writeQueue(q);
  console.log(`Smoker Tools: ${ok} pass / ${fail} fail`);
  process.exit(fail ? 1 : 0);
}

main();
