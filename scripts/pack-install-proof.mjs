#!/usr/bin/env node
/**
 * Publish dry-run: npm pack --dry-run listing + install packed tarball into a temp
 * consumer (no registry publish). Proves files[] and exports resolve after install.
 */
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packScratch = join(root, ".pack-proof");

function npm(args, opts = {}) {
  return spawnSync("npm", args, {
    cwd: root,
    encoding: "utf8",
    shell: true,
    ...opts,
  });
}

function fail(msg) {
  console.error(`pack-install-proof: FAIL — ${msg}`);
  process.exit(1);
}

function readPkgVersion() {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  if (!pkg.name || !pkg.version) fail("package.json missing name or version");
  return { name: pkg.name, version: pkg.version };
}

function parseDryRunPaths(stdout) {
  const paths = [];
  for (const line of stdout.split(/\r?\n/)) {
    const m = line.match(/npm notice\s+[\d.]+\s*[kKmMgG]?B\s+(.+?)\s*$/i);
    if (!m) continue;
    const rel = m[1].trim().replace(/\\/g, "/");
    if (rel.includes("/") || /\.(js|ts|md|json|css)$/.test(rel) || rel === "LICENSE") {
      paths.push(rel);
    }
  }
  return paths;
}

function ensureLibBuild() {
  const indexJs = join(root, "dist/lib/index.js");
  if (existsSync(indexJs)) return;
  console.log("pack-install-proof: dist/lib missing — running build:lib …");
  const r = npm(["run", "build:lib"], { stdio: "inherit", encoding: "buffer" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function main() {
  const { name, version } = readPkgVersion();
  ensureLibBuild();

  console.log("pack-install-proof: npm pack --dry-run …");
  const dry = npm(["pack", "--dry-run"]);
  if (dry.status !== 0) {
    if (dry.stdout) process.stdout.write(dry.stdout);
    if (dry.stderr) process.stderr.write(dry.stderr);
    fail("npm pack --dry-run exited non-zero");
  }
  const dryOut = `${dry.stdout ?? ""}${dry.stderr ?? ""}`;
  const listed = parseDryRunPaths(dryOut);
  const mustHave = ["dist/lib/index.js", "dist/lib/index.d.ts", "package.json", "LICENSE"];
  for (const rel of mustHave) {
    const hit = listed.some((p) => p === rel || p.endsWith(`/${rel}`));
    if (!hit) fail(`dry-run tarball missing required path: ${rel}`);
  }
  console.log(`pack-install-proof: dry-run OK (${listed.length} paths, includes dist/lib)`);

  rmSync(packScratch, { recursive: true, force: true });
  mkdirSync(packScratch, { recursive: true });

  console.log("pack-install-proof: npm pack …");
  const pack = npm(["pack", "--pack-destination", packScratch]);
  if (pack.status !== 0) {
    if (pack.stdout) process.stdout.write(pack.stdout);
    if (pack.stderr) process.stderr.write(pack.stderr);
    fail("npm pack exited non-zero");
  }

  const tgzName = `${name}-${version}.tgz`;
  const tgzPath = join(packScratch, tgzName);
  if (!existsSync(tgzPath)) {
    const found = readdirSync(packScratch).filter((f) => f.endsWith(".tgz"));
    fail(`expected ${tgzName} under .pack-proof (found: ${found.join(", ") || "none"})`);
  }

  const consumerRoot = mkdtempSync(join(tmpdir(), "lena-view-pack-proof-"));
  const tgzInConsumer = join(consumerRoot, tgzName);
  cpSync(tgzPath, tgzInConsumer);

  const consumerPkg = {
    name: "lena-pack-proof-consumer",
    private: true,
    type: "module",
    dependencies: {
      "lena-view": `file:${tgzName}`,
      "lightweight-charts": "5.0.9",
      react: "19.3.1",
      "react-dom": "19.3.1",
    },
  };
  writeFileSync(join(consumerRoot, "package.json"), `${JSON.stringify(consumerPkg, null, 2)}\n`);

  console.log(`pack-install-proof: npm install in temp consumer (${consumerRoot}) …`);
  const inst = spawnSync("npm", ["install"], {
    cwd: consumerRoot,
    encoding: "utf8",
    shell: true,
    stdio: "pipe",
  });
  if (inst.status !== 0) {
    console.error(inst.stdout);
    console.error(inst.stderr);
    fail("temp consumer npm install failed");
  }

  const installedRoot = join(consumerRoot, "node_modules", name);
  for (const rel of ["dist/lib/index.js", "dist/lib/chart.js", "dist/lib/index.d.ts"]) {
    if (!existsSync(join(installedRoot, rel))) fail(`installed package missing ${rel}`);
  }

  const probePath = join(consumerRoot, "probe.mjs");
  writeFileSync(
    probePath,
    `import { LENA_CHART_DEFAULTS } from "lena-view/chart";
import { generateBars } from "lena-view/data";
if (typeof LENA_CHART_DEFAULTS !== "object") throw new Error("chart export");
if (typeof generateBars !== "function") throw new Error("data export");
console.log(
  "import-ok",
  Object.keys(LENA_CHART_DEFAULTS).length,
  generateBars({ count: 3 }).length,
);
`,
  );
  const probe = spawnSync("node", [probePath], {
    cwd: consumerRoot,
    encoding: "utf8",
    shell: true,
  });
  if (probe.status !== 0) {
    console.error(probe.stdout);
    console.error(probe.stderr);
    fail("subpath import probe failed");
  }
  console.log(`pack-install-proof: ${probe.stdout.trim()}`);

  rmSync(consumerRoot, { recursive: true, force: true });
  console.log(
    `pack-install-proof: OK (${name}@${version} tarball install + chart/data imports; artifact ${tgzPath})`,
  );
}

main();