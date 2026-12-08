#!/usr/bin/env node
/**
 * Tree-shake / import-size budget: lena-view/chart vs root barrel.
 * Peers (react, lightweight-charts) are external — sizes are Lena publish chunks only.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distLib = join(root, "dist/lib");

/** Gzip ceiling for chart subpath chunks (chart.js + deps). */
const BUDGET_CHART_GZIP_KB = 17;
/** Gzip ceiling for root import (index.js + deps). */
const BUDGET_FULL_GZIP_KB = 40;
/** Full must stay materially heavier than chart-only. */
const MIN_FULL_TO_CHART_RATIO = 2;

function gzipBytes(buf) {
  return gzipSync(buf).length;
}

function fileGzip(path) {
  const raw = readFileSync(path);
  return { raw: raw.length, gzip: gzipBytes(raw) };
}

function distJsFiles() {
  if (!existsSync(distLib)) return [];
  return readdirSync(distLib)
    .filter((f) => f.endsWith(".js"))
    .map((f) => join(distLib, f));
}

function transitiveChunks(entryFile) {
  const seen = new Set();
  const queue = [entryFile];
  const files = [];
  while (queue.length) {
    const name = queue.pop();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const path = join(distLib, name);
    if (!existsSync(path)) continue;
    files.push(name);
    const code = readFileSync(path, "utf8");
    for (const m of code.matchAll(/from\s+["']\.\/([^"']+\.js)["']/g)) {
      queue.push(m[1]);
    }
  }
  return files;
}

function sliceFromEntry(entryFile) {
  const names = transitiveChunks(entryFile);
  let raw = 0;
  let gzip = 0;
  for (const name of names) {
    const m = fileGzip(join(distLib, name));
    raw += m.raw;
    gzip += m.gzip;
  }
  return { files: names, raw, gzip };
}

function ensureLibBuild() {
  const hasChart = distJsFiles().some((p) => /[/\\]chart\.js$/.test(p));
  if (hasChart) return;
  console.log("measure-import-size: dist/lib missing — running build:lib …");
  const r = spawnSync("npm", ["run", "build:lib"], { cwd: root, stdio: "inherit", shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function kb(bytes) {
  return bytes / 1024;
}

function fmtKb(bytes) {
  return `${kb(bytes).toFixed(2)} kB`;
}

function main() {
  ensureLibBuild();

  const chart = sliceFromEntry("chart.js");
  const data = sliceFromEntry("data.js");
  const full = sliceFromEntry("index.js");

  const ratio = full.gzip / Math.max(chart.gzip, 1);

  console.log("measure-import-size: dist/lib chunks (gzip, peers excluded)");
  console.log(`  chart subpath: ${fmtKb(chart.gzip)} raw ${fmtKb(chart.raw)}  files=${chart.files.join(", ")}`);
  console.log(`  data subpath:  ${fmtKb(data.gzip)} raw ${fmtKb(data.raw)}  files=${data.files.join(", ")}`);
  console.log(`  root barrel:   ${fmtKb(full.gzip)} raw ${fmtKb(full.raw)}  files=${full.files.join(", ")}`);
  console.log(`  full/chart gzip ratio: ${ratio.toFixed(2)}×`);

  const failures = [];
  if (kb(chart.gzip) > BUDGET_CHART_GZIP_KB) {
    failures.push(`chart gzip ${kb(chart.gzip).toFixed(2)} kB > budget ${BUDGET_CHART_GZIP_KB} kB`);
  }
  if (kb(full.gzip) > BUDGET_FULL_GZIP_KB) {
    failures.push(`full gzip ${kb(full.gzip).toFixed(2)} kB > budget ${BUDGET_FULL_GZIP_KB} kB`);
  }
  if (ratio < MIN_FULL_TO_CHART_RATIO) {
    failures.push(`full/chart ratio ${ratio.toFixed(2)} < min ${MIN_FULL_TO_CHART_RATIO}`);
  }
  if (full.gzip <= chart.gzip) {
    failures.push("root barrel must be larger gzip than chart subpath");
  }
  if (data.gzip >= chart.gzip) {
    failures.push("data subpath should stay smaller than chart subpath");
  }

  if (failures.length) {
    console.error("measure-import-size: FAIL");
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }

  console.log(
    `measure-import-size: OK (budgets chart≤${BUDGET_CHART_GZIP_KB} kB full≤${BUDGET_FULL_GZIP_KB} kB gzip, ratio≥${MIN_FULL_TO_CHART_RATIO})`,
  );
}

main();