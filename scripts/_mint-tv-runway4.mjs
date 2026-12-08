import crypto from "node:crypto";
import fs from "node:fs";

const openDir = "starters/open";
fs.mkdirSync(openDir, { recursive: true });

const jobs = [
  ["r3", "08-indicators.md", "Aroon indicator up/down lines"],
  ["r3", "08-indicators.md", "Linear Regression channel overlay"],
  ["r3", "02-tools.md", "Elliott Triangle ABCDE pattern"],
  ["r3", "02-tools.md", "Elliott Double Combo WXY"],
  ["r3", "02-tools.md", "Bars Pattern replay ghost candles"],
  ["r4", "02-tools.md", "Path tool click-finish polyline alias polish"],
  ["r4", "02-tools.md", "Callout annotation pointer + text box"],
  ["r4", "03-chrome.md", "Object tree multi-select delete"],
  ["r4", "03-chrome.md", "Drawing clone duplicate hotkey"],
  ["r4", "01-chart.md", "Crosshair sync price+time labels on all panes"],
  ["r5", "03-chrome.md", "Layout save/load named layouts localStorage"],
  ["r5", "03-chrome.md", "Watchlist star favorites persist"],
  ["r5", "10-replay-alerts.md", "Alert condition builder price cross UI"],
  ["r5", "01-chart.md", "Volume profile visible range mode"],
  ["r5", "08-indicators.md", "Indicator template packs save local"],
  ["r6", "06-data.md", "Custom interval input mm:ss"],
  ["r6", "12-performance.md", "Offscreen canvas drawing layer experiment toggle"],
  ["r6", "05-package.md", "Storybook-free embed examples folder"],
  ["r6", "03-chrome.md", "Hotlist panel local mover stub"],
  ["r6", "03-chrome.md", "Details panel symbol meta stub"],
];

function slug(s) {
  return s.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42);
}

function covered(s) {
  for (const d of ["starters/_done", "starters/_already_true", "starters/open"]) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (f.toLowerCase().includes(s.toLowerCase().slice(0, 24))) return true;
    }
  }
  return false;
}

let n = 0;
for (const [rankTag, lane, job] of jobs) {
  const s = slug(job);
  if (covered(s)) continue;
  const id = `ST-${crypto.randomBytes(5).toString("hex")}`;
  const name = `${id}-${rankTag}-${s}.md`;
  fs.writeFileSync(
    `${openDir}/${name}`,
    `---
id: ${id}
sev: P3
rank: ${Number(rankTag.slice(1))}
lane: ${lane}
hours: 1-4
source: todos/${lane}
priority: defer-until-burn-order
phase: M0-deep
---

# JOB
${job}

# DONE WHEN
- Observable ship; typecheck/smoke green when code touched
- Catalog wire or honest already-true park

# BANS
- No TradingView cloud / homemade chart engine / Origin
- Move to starters/_done/ when done
`,
  );
  n++;
}
console.log(
  `minted ${n}; open=${fs.readdirSync(openDir).filter((f) => f.startsWith("ST-")).length}`,
);
