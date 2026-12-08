/**
 * Coalesce mid-swarm race duplicates so typecheck can go green.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function write(rel, text) {
  const p = path.join(root, rel);
  fs.writeFileSync(p, text);
  console.log("wrote", rel, text.length);
}

function patch(rel, fn) {
  const p = path.join(root, rel);
  const before = fs.readFileSync(p, "utf8");
  const after = fn(before);
  if (after !== before) {
    fs.writeFileSync(p, after);
    console.log("patched", rel);
  } else {
    console.log("ok", rel);
  }
}

// --- types.ts: dedupe chartTimeZone / compareDualAxis ---
patch("src/chart/types.ts", (src) => {
  // Keep first occurrence of each prop in LenaChartProps; drop trailing dupes before closing };
  return src.replace(
    /(export type LenaChartProps = \{)([\s\S]*?)(\n\};)/,
    (_m, a, body, c) => {
      const lines = body.split("\n");
      const seen = new Set();
      const out = [];
      for (const line of lines) {
        const key = line.match(/^\s*([A-Za-z_][\w?]*)\s*[?:]/)?.[1];
        if (key && (key === "chartTimeZone" || key === "compareDualAxis")) {
          if (seen.has(key)) continue;
          seen.add(key);
        }
        out.push(line);
      }
      return a + out.join("\n") + c;
    },
  );
});

// --- ChartCanvas: drop trailing duplicate attrs ---
patch("src/components/ChartCanvas.tsx", (src) =>
  src.replace(
    /\n\s*chartTimeZone=\{desk\.chartTimeZone\}\n\s*compareDualAxis=\{desk\.compareDualAxis\}\n(\s*replay=\{)/,
    "\n$1",
  ),
);

// --- LenaChart imports + timezone applyOptions ---
patch("src/chart/LenaChart.tsx", (src) => {
  // Normalize deskPrefs / chartLocalization imports to a single pair
  let s = src.replace(
    /\nimport \{ resolveChartTimezone, type ChartTimezone \} from "\.\.\/lib\/deskPrefs";\n/g,
    "\n",
  );
  s = s.replace(
    /\nimport \{ localizationForTimezone \} from "\.\.\/lib\/chartLocalization";\n/g,
    "\n",
  );
  // Insert once after fmtPrice import if present, else after channelTools
  if (!s.includes('from "../lib/chartLocalization"')) {
    if (s.includes('from "../lib/format"')) {
      s = s.replace(
        /import \{ fmtPrice \} from "\.\.\/lib\/format";/,
        `import { fmtPrice } from "../lib/format";\nimport { localizationForTimezone } from "../lib/chartLocalization";\nimport { type ChartTimezone } from "../lib/deskPrefs";`,
      );
    } else {
      s = s.replace(
        /from "\.\.\/lib\/channelTools";/,
        `from "../lib/channelTools";\nimport { localizationForTimezone } from "../lib/chartLocalization";\nimport { type ChartTimezone } from "../lib/deskPrefs";`,
      );
    }
  }
  // Fix applyOptions timezone → timeFormatter
  s = s.replace(
    /chart\.applyOptions\(\{\s*localization:\s*\{\s*timezone:\s*resolveChartTimezone\(tz\),\s*\},\s*\}\);/,
    `chart.applyOptions({
      localization: localizationForTimezone(tz),
    });`,
  );
  return s;
});

// --- VolumeProfileHistogramOverlay ---
patch("src/chart/VolumeProfileHistogramOverlay.tsx", (src) => {
  let s = src;
  s = s.replace(/ProfileValueLevels/g, "ProfileValueArea");
  // Avoid shadowing prop `levels` with local const
  s = s.replace(
    /const levels = computeProfileValueArea\(bins\);/,
    `const valueArea = levels ?? computeProfileValueArea(bins);`,
  );
  s = s.replace(/if \(levels\) \{/, "if (valueArea) {");
  s = s.replace(/\[levels\.poc,/g, "[valueArea.poc,");
  s = s.replace(/\[levels\.vah,/g, "[valueArea.vah,");
  s = s.replace(/\[levels\.val,/g, "[valueArea.val,");
  return s;
});

// --- SettingsModal unused ChartTimezone import ---
patch("src/components/SettingsModal.tsx", (src) =>
  src.replace(
    /import \{ CHART_TIMEZONE_OPTIONS, type ChartTimezone \} from "\.\.\/lib\/deskPrefs";/,
    `import { CHART_TIMEZONE_OPTIONS } from "../lib/deskPrefs";`,
  ),
);

// --- useDeskState: ensure setAllDrawingsLocked once in return ---
patch("src/hooks/useDeskState.ts", (src) => {
  let s = src;
  // Drop early aliases if still present before toggleFavoriteTool
  s = s.replace(
    /(\}, \[\]\);\s*)\n\s*const setChartTimeZone = setChartTimezone;\s*\n\s*const chartTimeZone = chartTimezone;\s*\n(\s*const toggleFavoriteTool)/,
    "$1\n$2",
  );
  // Dedupe setAllDrawingsLocked in return
  let seen = false;
  s = s.replace(/(\n\s*)setAllDrawingsLocked,/g, (m, sp) => {
    if (seen) return "";
    seen = true;
    return m;
  });
  // If never exported, inject after setLockDrawings
  if (!/setAllDrawingsLocked,/.test(s.match(/return \{[\s\S]*?\n\s*\};/)?.[0] ?? "")) {
    s = s.replace(/(\n\s*setLockDrawings,)/, `$1\n    setAllDrawingsLocked,`);
  }
  return s;
});

console.log("stabilize-race done");
