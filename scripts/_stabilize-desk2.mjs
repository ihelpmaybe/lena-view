/**
 * One-shot desk stabilize after swarm races.
 * - Drop early chartTimeZone aliases (keep pre-return ones)
 * - Ensure setAllDrawingsLocked is exported once in return
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const deskPath = path.join(root, "src/hooks/useDeskState.ts");
let src = fs.readFileSync(deskPath, "utf8");

// Remove early aliases right after setChartTimezone callback
src = src.replace(
  /(\s*saveChartTimezone\(tz\);\s*\}, \[\]\);\s*)\n\s*const setChartTimeZone = setChartTimezone;\s*\n\s*const chartTimeZone = chartTimezone;\s*\n/,
  "$1\n",
);

// Ensure pre-return aliases exist once
if (!/const chartTimeZone = chartTimezone;/.test(src)) {
  src = src.replace(
    /(const applyDrawingTemplate = useCallback)/,
    `const chartTimeZone = chartTimezone;\n  const setChartTimeZone = setChartTimezone;\n  const showHotkeyHelp = showHotkeyCheatSheet;\n  const setShowHotkeyHelp = setShowHotkeyCheatSheet;\n\n  $1`,
  );
}

// Dedupe pre-return alias block if doubled
src = src.replace(
  /(const chartTimeZone = chartTimezone;\s*\n\s*const setChartTimeZone = setChartTimezone;\s*\n)(\s*const chartTimeZone = chartTimezone;\s*\n\s*const setChartTimeZone = setChartTimezone;\s*\n)+/g,
  "$1",
);

// Ensure setAllDrawingsLocked appears exactly once in return object, near setLockDrawings
if (!/return \{[\s\S]*setAllDrawingsLocked[\s\S]*\};\s*\n\}/.test(src)) {
  src = src.replace(
    /(setLockDrawings,\s*\n)/,
    `$1    setAllDrawingsLocked,\n`,
  );
} else {
  // If duplicated in return, keep first only
  let seen = false;
  src = src.replace(/(\s*)setAllDrawingsLocked,\n/g, (m) => {
    if (seen) return "";
    seen = true;
    return m;
  });
}

fs.writeFileSync(deskPath, src);
console.log("wrote", deskPath, src.length);
