/**
 * Source smokes for rank-6 chrome/data starters (no browser).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const checks = [];
const check = (ok, name) => checks.push({ ok, name });

const tree = read("src/components/panels/ObjectTreePanel.tsx");
check(/tree-filter/.test(tree) && /Filter drawings/.test(tree), "object-tree-search");
check(/setAllDrawingsLocked/.test(tree), "drawing-lock-all");

const desk = read("src/hooks/useDeskState.ts");
check(/stayInDrawing/.test(desk) && /saveStayInDrawing|saveDeskChromePrefs/.test(desk), "stay-in-drawing-persist");
check(/toolFavorites/.test(desk), "favorites-toolbar-state");
check(/symbolRecent/.test(desk), "symbol-recent");

const left = read("src/components/LeftToolbar.tsx");
check(/rail-favorites/.test(left), "favorites-toolbar-ui");

check(/HotkeyHelpModal/.test(read("src/components/HotkeyHelpModal.tsx")), "hotkey-cheat-sheet");
check(/DESK_HOTKEYS/.test(read("src/lib/hotkeyCatalog.ts")), "hotkey-catalog");

check(/useWatchlistQuotes/.test(read("src/hooks/useWatchlistQuotes.ts")), "watchlist-quotes");

const search = read("src/components/SymbolSearchModal.tsx");
check(/symbolRecent|Recent/.test(search), "symbol-search-recent");

check(/param\.time == null/.test(read("src/chart/LenaChart.tsx")), "crosshair-clear-on-leave");

const compare = read("src/chart/compareSeries.ts");
check(/dualAxis/.test(compare), "compare-dual-axis");

check(/useBarCloseCountdown/.test(read("src/hooks/useBarCloseCountdown.ts")), "bar-close-countdown");

check(/CHART_TIMEZONE_OPTIONS/.test(read("src/components/SettingsModal.tsx")), "timezone-selector");

check(/downloadChartStagePng/.test(read("src/components/TopToolbar.tsx")), "png-export-button");

check(fs.existsSync(path.join(ROOT, "docs/recipe-theme-tokens.md")), "recipe-theme-tokens");

const fail = checks.filter((c) => !c.ok);
for (const c of checks) console.log(`${c.ok ? "PASS" : "FAIL"} ${c.name}`);
if (fail.length) {
  console.error(`smoke-chrome-drains: ${fail.length} fail`);
  process.exit(1);
}
console.log("smoke-chrome-drains: OK");