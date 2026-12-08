/**
 * Object tree ↔ legend stay in sync — both bind `desk.indicators` (same ids/visibility).
 * No browser; source contract smoke.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const legend = fs.readFileSync(path.join(ROOT, "src/components/IndicatorLegend.tsx"), "utf8");
const tree = fs.readFileSync(path.join(ROOT, "src/components/panels/ObjectTreePanel.tsx"), "utf8");
const desk = fs.readFileSync(path.join(ROOT, "src/hooks/useDeskState.ts"), "utf8");

const checks = [];
const check = (ok, name, detail) => {
  checks.push({ ok, name, detail });
};

check(/indicators\.map\(\(ind\)/.test(legend), "legend-maps-indicators", "IndicatorLegend maps indicators");
check(/indicators\.map\(\(ind\)/.test(tree), "tree-maps-indicators", "ObjectTreePanel maps desk.indicators");
check(/onToggleVisible\(ind\.id\)/.test(legend), "legend-visibility-cb", "legend hide/show via onToggleVisible");
check(/toggleIndicatorVisible\(ind\.id\)/.test(tree), "tree-visibility", "object tree hide/show via desk.toggleIndicatorVisible");
check(/onRemove\(ind\.id\)/.test(legend), "legend-remove-cb", "legend remove via onRemove");
check(/removeIndicator\(ind\.id\)/.test(tree), "tree-remove", "object tree remove via desk.removeIndicator");
check(/useState<ActiveIndicator/.test(desk) || /indicators, setIndicators/.test(desk), "desk-owns-indicators", "useDeskState owns indicators array");
check(
  /toggleIndicatorVisible/.test(desk) && /removeIndicator/.test(desk),
  "desk-mutators",
  "desk exposes toggle + remove used by both faces",
);
check(/reorderIndicators/.test(desk), "desk-reorder", "useDeskState exposes reorderIndicators");
check(/onReorder/.test(legend), "legend-reorder-cb", "IndicatorLegend accepts onReorder");

const chartCanvas = fs.readFileSync(path.join(ROOT, "src/components/ChartCanvas.tsx"), "utf8");
const lenaChart = fs.readFileSync(path.join(ROOT, "src/chart/LenaChart.tsx"), "utf8");
check(/onRemoveIndicator=\{desk\.removeIndicator\}/.test(chartCanvas), "canvas-remove", "ChartCanvas → desk.removeIndicator");
check(/onToggleIndicatorVisible=\{desk\.toggleIndicatorVisible\}/.test(chartCanvas), "canvas-toggle", "ChartCanvas → desk.toggleIndicatorVisible");
check(
  /onReorderIndicators=\{isPrimary \? desk\.reorderIndicators : undefined\}/.test(chartCanvas),
  "canvas-reorder",
  "ChartCanvas → desk.reorderIndicators (primary pane)",
);
check(/onToggleVisible=\{\(id\) => props\.onToggleIndicatorVisible/.test(lenaChart), "legend-desk-bridge", "LenaChart bridges legend toggle to desk");
check(/ObjectTreePanel/.test(fs.readFileSync(path.join(ROOT, "src/components/RightSidebar.tsx"), "utf8")), "sidebar-tree", "RightSidebar mounts ObjectTreePanel");

const fail = checks.filter((c) => !c.ok);
for (const c of checks) {
  console.log(`${c.ok ? "PASS" : "FAIL"} ${c.name} — ${c.detail}`);
}
if (fail.length) {
  console.error(`smoke-object-tree-legend: ${fail.length} fail`);
  process.exit(1);
}
console.log("smoke-object-tree-legend: OK");
