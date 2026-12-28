import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const forbidden = /lightweight[-_]charts|charting_library|@tradingview\//i;
const failures = [];

function scanManifest(file) {
  const abs = path.join(root, file);
  if (!fs.existsSync(abs)) return;
  const text = fs.readFileSync(abs, "utf8");
  if (forbidden.test(text)) failures.push(`${file}: references a removed charting library`);
}

for (const file of [
  "package.json",
  "package-lock.json",
  "examples/minimal/package.json",
  "examples/minimal/package-lock.json",
]) scanManifest(file);

const ignored = new Set(["node_modules", ".git", "dist", ".vite"]);
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(abs);
    } else if (/\.(?:[cm]?[jt]sx?|json|html)$/.test(entry.name)) {
      const text = fs.readFileSync(abs, "utf8");
      const rel = path.relative(root, abs).replaceAll("\\", "/");
      if (entry.name === "package.json" || entry.name === "package-lock.json") {
        if (forbidden.test(text)) failures.push(`${rel}: references a removed charting library`);
        continue;
      }
      const imports = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*|\brequire\s*\(\s*)["']([^"']+)["']/g;
      for (const match of text.matchAll(imports)) {
        if (forbidden.test(match[1])) failures.push(`${rel}: imports ${match[1]}`);
      }
    }
  }
}

for (const dir of ["src", "examples", "packages", "bots", "scripts", "stories", ".storybook"]) {
  walk(path.join(root, dir));
}
for (const entry of fs.readdirSync(root)) {
  if (/^vite(?:\..+)?\.config\.[cm]?[jt]s$/.test(entry)) {
    const text = fs.readFileSync(path.join(root, entry), "utf8");
    if (forbidden.test(text)) failures.push(`${entry}: references a removed charting library`);
  }
}

if (failures.length) {
  console.error([...new Set(failures)].join("\n"));
  process.exit(1);
}
console.log("Chart dependency check passed: Lena View uses its in-house canvas renderer.");
