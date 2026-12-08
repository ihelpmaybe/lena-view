#!/usr/bin/env node
/**
 * Proves smokers exit 0 on good paths and non-zero on the documented fail fixture.
 * Run: npm run smoke:verify
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  emptyQueue,
  killFinding,
  openBlockingHighFindings,
  upsertFinding,
} from "./queue-lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function testHighFindingPolicy() {
  const q = emptyQueue();
  upsertFinding(q, {
    bot: "smokerTools",
    check: "policy-fixture",
    detail: "fixture",
    severity: "high",
  });
  if (openBlockingHighFindings(q, { bot: "smokerTools" }).length !== 1) {
    throw new Error("expected one blocking high for smokerTools");
  }
  if (killFinding(q, { bot: "smokerTools", check: "policy-fixture", killNote: "" })) {
    throw new Error("empty killNote must not waive");
  }
  const killed = killFinding(q, {
    bot: "smokerTools",
    check: "policy-fixture",
    killNote: "verify-smokers in-memory waiver",
  });
  if (!killed || killed.status !== "killed") {
    throw new Error("killFinding must set status killed");
  }
  if (openBlockingHighFindings(q, { bot: "smokerTools" }).length !== 0) {
    throw new Error("killed high must not block");
  }
  console.log("OK  high-finding policy (in-memory)");
}

function runScript(name, extraEnv = {}) {
  const r = spawnSync(process.execPath, [path.join(ROOT, "bots", name)], {
    cwd: ROOT,
    env: { ...process.env, ...extraEnv },
    encoding: "utf8",
  });
  const code = r.status ?? 1;
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  return code;
}

let failures = 0;

try {
  testHighFindingPolicy();
} catch (e) {
  console.log(`BAD  high-finding policy → ${e.message}`);
  failures++;
}

function expect(label, code, wantZero) {
  const ok = wantZero ? code === 0 : code !== 0;
  console.log(`${ok ? "OK" : "BAD"}  ${label} → exit ${code} (want ${wantZero ? "0" : "non-zero"})`);
  if (!ok) failures++;
}

expect("smoke-logic (good)", runScript("smoke-logic.mjs"), true);
expect("smoke-tools (good)", runScript("smoke-tools.mjs"), true);
expect(
  "smoke-logic (fail-known)",
  runScript("smoke-logic.mjs", { LENA_SMOKE_FIXTURE: "fail-known" }),
  false,
);
expect(
  "smoke-tools (fail-known)",
  runScript("smoke-tools.mjs", { LENA_SMOKE_FIXTURE: "fail-known" }),
  false,
);

if (failures) {
  console.error(`verify-smokers: ${failures} check(s) failed`);
  process.exit(1);
}
console.log("verify-smokers: all exit-code checks passed");
process.exit(0);