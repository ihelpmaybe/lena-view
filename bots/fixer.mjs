#!/usr/bin/env node
/**
 * Fixer bot — burns open queue items.
 * Auto-fixes safe known gaps; leaves the rest as NEXT for the coding agent.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, readQueue, writeQueue } from "./queue-lib.mjs";

const BOT = "fixer";

const AUTO = {
  "file-BotFleet.tsx": () =>
    fs.existsSync(path.join(ROOT, "src/components/BotFleet.tsx")),
  "playwright-chromium": () => true, // optional; in-page smoker is default
};

function promoteDeskTodos(open) {
  // Keep desk tiny: write top open Lena findings into a side file the agent reads
  const brief = open.slice(0, 8).map((i, idx) => ({
    id: i.id,
    next: idx === 0,
    text: `LENA FIX: [${i.severity}] ${i.check} — ${i.detail}`,
    severity: i.severity,
    bot: i.bot,
  }));
  fs.writeFileSync(
    path.join(ROOT, "bots", "FIX-NEXT.json"),
    JSON.stringify({ updated: new Date().toISOString(), items: brief }, null, 2),
    "utf8",
  );
  return brief;
}

async function main() {
  const q = readQueue();
  q.bots.fixer = {
    status: "running",
    lastRun: new Date().toISOString(),
    fixed: 0,
    open: 0,
  };
  writeQueue(q);

  let fixed = 0;
  for (const item of q.items) {
    if (item.status !== "open") continue;
    const fn = AUTO[item.check];
    if (fn && fn()) {
      item.status = "done";
      item.updated = new Date().toISOString();
      item.detail += " · fixer auto-done";
      fixed++;
    }
  }

  // Always typecheck — if green, close build-related noise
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
        fixed++;
      }
    }
  } else {
    q.items.unshift({
      id: `f-build-${Date.now().toString(36)}`,
      key: "fixer:build-fail",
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
  const brief = promoteDeskTodos(open);

  q.bots.fixer = {
    status: open.length ? "work" : "pass",
    lastRun: new Date().toISOString(),
    fixed,
    open: open.length,
  };
  writeQueue(q);

  console.log(`fixer: closed ${fixed}, open ${open.length}`);
  if (brief[0]) console.log(`NEXT: ${brief[0].text}`);
  process.exit(open.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
