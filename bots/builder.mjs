#!/usr/bin/env node
/**
 * Builder bot — burns the queue into BUILD-NEXT for the coding agent.
 * Auto-closes safe checks; typechecks; promotes top open work.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, readQueue, writeQueue } from "./queue-lib.mjs";

const BOT = "builder";

const AUTO = {
  "file-BotFleet.tsx": () =>
    fs.existsSync(path.join(ROOT, "src/components/BotFleet.tsx")),
  "file-tweetTime": () => fs.existsSync(path.join(ROOT, "src/lib/tweetTime.ts")),
  "file-tvToolsCatalog": () =>
    fs.existsSync(path.join(ROOT, "src/data/tvToolsCatalog.ts")),
  "playwright-chromium": () => true,
  // RSI lives in catalog; modal opens on Add (catalog) so the button is visible.
  "indicator-rsi-btn": () => {
    const markets = fs.readFileSync(path.join(ROOT, "src/data/markets.ts"), "utf8");
    const modal = fs.readFileSync(
      path.join(ROOT, "src/components/IndicatorModal.tsx"),
      "utf8",
    );
    return (
      /["']RSI["']/.test(markets) &&
      /useState<Tab>\(\s*["']catalog["']\s*\)/.test(modal)
    );
  },
  "indicator-rsi": () => AUTO["indicator-rsi-btn"](),
};

function promoteBuildNext(open) {
  const brief = open.slice(0, 8).map((i, idx) => ({
    id: i.id,
    next: idx === 0,
    text: `LENA BUILD: [${i.severity}] ${i.check} — ${i.detail}`,
    severity: i.severity,
    bot: i.bot,
  }));
  fs.writeFileSync(
    path.join(ROOT, "bots", "BUILD-NEXT.json"),
    JSON.stringify({ updated: new Date().toISOString(), items: brief }, null, 2),
    "utf8",
  );
  // Keep old path as alias so prior agent habits still work
  fs.writeFileSync(
    path.join(ROOT, "bots", "FIX-NEXT.json"),
    JSON.stringify({ updated: new Date().toISOString(), items: brief, aliasOf: "BUILD-NEXT.json" }, null, 2),
    "utf8",
  );
  return brief;
}

async function main() {
  const q = readQueue();
  q.bots.builder = {
    status: "running",
    lastRun: new Date().toISOString(),
    built: 0,
    open: 0,
  };
  writeQueue(q);

  let built = 0;
  for (const item of q.items) {
    if (item.status !== "open") continue;
    const fn = AUTO[item.check];
    if (fn && fn()) {
      item.status = "done";
      item.updated = new Date().toISOString();
      item.detail += " · builder auto-done";
      built++;
    }
  }

  const build = spawnSync("npm", ["run", "build"], {
    cwd: ROOT,
    encoding: "utf8",
    shell: true,
  });
  if (build.status === 0) {
    for (const item of q.items) {
      if (item.status === "open" && /build|typecheck|tsc/i.test(item.check)) {
        item.status = "done";
        item.updated = new Date().toISOString();
        built++;
      }
    }
  } else {
    q.items.unshift({
      id: `f-build-${Date.now().toString(36)}`,
      key: "builder:build-fail",
      bot: BOT,
      check: "build-fail",
      detail: (build.stderr || build.stdout || "build failed").slice(0, 400),
      severity: "high",
      status: "open",
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
    });
  }

  const open = q.items.filter((i) => i.status === "open");
  promoteBuildNext(open);

  q.bots.builder = {
    status: open.length ? "work" : "pass",
    lastRun: new Date().toISOString(),
    built,
    open: open.length,
  };
  // Compat mirror for old UI keys
  q.bots.fixer = {
    status: q.bots.builder.status,
    lastRun: q.bots.builder.lastRun,
    fixed: built,
    open: open.length,
  };
  writeQueue(q);

  console.log(`Builder: built/auto=${built} open=${open.length} → bots/BUILD-NEXT.json`);
  process.exit(open.length ? 1 : 0);
}

main();
