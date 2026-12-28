#!/usr/bin/env node
/**
 * Builder bot — burns the queue into BUILD-NEXT for the coding agent.
 * Auto-closes safe checks; typechecks; promotes top open work.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  ROOT,
  exitIfBlockingHighs,
  highFindingPolicy,
  readQueue,
  writeQueue,
} from "./queue-lib.mjs";
import {
  maybeWakeBuildNext,
  readBuildNextSnapshot,
  snapshotFromItems,
} from "./wake-lib.mjs";

const BOT = "builder";

const AUTO = {
  "file-smoke-server.mjs": () =>
    fs.existsSync(path.join(ROOT, "bots/smoke-server.mjs")),
  "file-tweetTime": () => fs.existsSync(path.join(ROOT, "src/lib/tweetTime.ts")),
  "file-toolsCatalog": () =>
    fs.existsSync(path.join(ROOT, "src/data/toolsCatalog.ts")),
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
  const before = readBuildNextSnapshot();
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
  maybeWakeBuildNext(before, snapshotFromItems(brief), "builder");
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
    const lines = `${build.stdout || ""}\n${build.stderr || ""}`
      .split(/\r?\n/)
      .filter((line) => line.trim() && !/^npm (?:warn|notice)\b/i.test(line.trim()));
    const errors = lines.filter((line) => /error|failed|cannot|exception/i.test(line));
    const detail = (errors.length ? errors : lines).join("\n") ||
      build.error?.message || `Build failed with exit code ${build.status}`;
    q.items.unshift({
      id: `f-build-${Date.now().toString(36)}`,
      key: "builder:build-fail",
      bot: BOT,
      check: "build-fail",
      detail: detail.slice(0, 400),
      severity: "high",
      status: "open",
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
    });
  }

  const open = q.items.filter((i) => i.status === "open");
  const { blocking: blockingHigh } = highFindingPolicy(q, { scope: "global" });
  promoteBuildNext(open);

  const policyCode = exitIfBlockingHighs(q, {
    scope: "global",
    label: "builder",
  });
  const fail = open.length || policyCode;

  q.bots.builder = {
    status: blockingHigh.length ? "fail" : open.length ? "work" : "pass",
    lastRun: new Date().toISOString(),
    built,
    open: open.length,
    blockingHigh: blockingHigh.length,
  };
  writeQueue(q);

  console.log(
    `Builder: built/auto=${built} open=${open.length} blockingHigh=${blockingHigh.length} → bots/BUILD-NEXT.json`,
  );
  process.exit(fail ? 1 : 0);
}

main();
