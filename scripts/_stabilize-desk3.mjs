/**
 * Coalesce useDeskState after parallel swarm races.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const p = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/hooks/useDeskState.ts");
let src = fs.readFileSync(p, "utf8");

// Ensure imports
const need = [
  ['import type { Bar } from "../data/ohlc";', /from "\.\.\/data\/ohlc"/],
  [
    'import {\n  appendAlertLog,\n  clearAlertLog,\n  loadAlertLog,\n  type AlertLogEntry,\n} from "../lib/alertLog";',
    /from "\.\.\/lib\/alertLog"/,
  ],
  [
    'import {\n  copyDrawingsToClipboard,\n  pasteDrawingsFromClipboard,\n  remappedDrawingPaste,\n} from "../lib/drawingClipboard";',
    /from "\.\.\/lib\/drawingClipboard"/,
  ],
  ['import { createCsvBarFeed } from "../lib/csvBarFeed";', /from "\.\.\/lib\/csvBarFeed"/],
];
for (const [stmt, re] of need) {
  if (!re.test(src)) {
    src = src.replace(
      /from "\.\.\/lib\/deskPrefs";\n/,
      `from "../lib/deskPrefs";\n${stmt}\n`,
    );
  }
}

// Keep first showGoToDate state; drop later duplicates
{
  let seen = false;
  src = src.replace(
    /const \[showGoToDate, setShowGoToDate\] = useState\(false\);\n/g,
    (m) => {
      if (seen) return "";
      seen = true;
      return m;
    },
  );
}

// Keep first updateDrawing callback block
{
  const re =
    /const updateDrawing = useCallback\(\s*\(id: string, patch: Partial<Drawing>\) => \{[\s\S]*?\}, \[commitDrawings\]\);\n\n/g;
  const matches = src.match(re) || [];
  if (matches.length > 1) {
    let i = 0;
    src = src.replace(re, (m) => {
      i++;
      return i === 1 ? m : "";
    });
  }
}

// Keep first addPriceLineAlert
{
  const re = /const addPriceLineAlert = useCallback\([\s\S]*?\}, \[symbol\.symbol\]\);\n\n/g;
  const matches = src.match(re) || [];
  if (matches.length > 1) {
    let i = 0;
    src = src.replace(re, (m) => {
      i++;
      return i === 1 ? m : "";
    });
  }
}

// Ensure return exports for new chrome (once each)
function ensureReturnProp(name) {
  const ret = src.match(/return \{[\s\S]*?\n\s*\};\s*\n\}/);
  if (!ret) return;
  if (new RegExp(`\\b${name},`).test(ret[0])) return;
  src = src.replace(/(\n\s*setShowToolsCatalog,)/, `$1\n    ${name},`);
}

for (const name of [
  "showGoToDate",
  "setShowGoToDate",
  "mtfOverlay",
  "setMtfOverlay",
  "csvLabel",
  "alertLog",
  "mockWsRunning",
  "setMockWsRunning",
  "addPriceLineAlert",
  "exportDrawingsClipboard",
  "importDrawingsClipboard",
  "applyCsvBars",
  "clearCsvBars",
  "pushAlertLog",
  "wipeAlertLog",
]) {
  // only add if symbol exists in file body
  if (new RegExp(`\\b${name}\\b`).test(src)) ensureReturnProp(name);
}

fs.writeFileSync(p, src);
console.log("wrote", p, "len", src.length);
