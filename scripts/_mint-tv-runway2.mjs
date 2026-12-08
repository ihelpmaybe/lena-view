import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const openDir = "starters/open";
fs.mkdirSync(openDir, { recursive: true });

const jobs = [
  ["r5", "02-tools.md", "Price Note annotation — one-click price label chip"],
  ["r5", "02-tools.md", "Signpost annotation — vertical flag with text"],
  ["r5", "02-tools.md", "Anchored Text — stays pinned in pane coords"],
  ["r5", "02-tools.md", "Curve shape — quadratic bezier two-click"],
  ["r5", "02-tools.md", "Arc shape — circular arc two-click"],
  ["r5", "02-tools.md", "Double Curve — two-bulge path"],
  ["r5", "02-tools.md", "Rotated Rectangle — store angle + corners"],
  ["r5", "02-tools.md", "Schiff Pitchfork — map→distinct geometry"],
  ["r5", "02-tools.md", "Modified Schiff Pitchfork"],
  ["r5", "02-tools.md", "Inside Pitchfork"],
  ["r5", "02-tools.md", "Flat Top/Bottom channel variant"],
  ["r5", "02-tools.md", "Disjoint Channel true rails"],
  ["r5", "02-tools.md", "Regression Trend line (least squares)"],
  ["r5", "02-tools.md", "Trend-Based Fib Time zones"],
  ["r6", "01-chart.md", "Crosshair sync dual pane — linkedCrosshair polish"],
  ["r6", "01-chart.md", "Price scale dual-axis for compare symbols"],
  ["r6", "01-chart.md", "Countdown to bar close chip"],
  ["r6", "01-chart.md", "Timezone selector for time axis labels"],
  ["r6", "03-chrome.md", "Object tree search filter"],
  ["r6", "03-chrome.md", "Drawing lock all / unlock all"],
  ["r6", "03-chrome.md", "Stay in drawing mode persist"],
  ["r6", "03-chrome.md", "Favorites toolbar row for tools"],
  ["r6", "03-chrome.md", "Hotkey cheat sheet panel"],
  ["r6", "05-package.md", "Embed recipe — controlled indicators"],
  ["r6", "05-package.md", "Embed recipe — theme tokens CSS import"],
  ["r6", "06-data.md", "Watchlist last/chg% columns from bars"],
  ["r6", "06-data.md", "Symbol search recent history"],
  ["r6", "10-replay-alerts.md", "Alert sound picker local files"],
  ["r6", "10-replay-alerts.md", "Drawing break alert evaluator stub"],
  ["r6", "12-performance.md", "Viewport drawing decimate tune"],
  ["r7", "02-tools.md", "Forecast tool honest stub docs"],
  ["r7", "02-tools.md", "Projection tool honest stub docs"],
  ["r7", "02-tools.md", "Ghost Feed dash style already-true verify"],
  ["r7", "02-tools.md", "Icon sticker emoji local glyph set"],
  ["r7", "01-chart.md", "4-pane layout grid"],
  ["r7", "05-package.md", "PNG export snapshot button"],
  ["r7", "14-pulse-optional.md", "Pulse feed adapter behind BarFeed"],
  ["r6", "04-bots.md", "Parallel /run wait-until-idle gate"],
  ["r6", "04-bots.md", "Fix smoker lastRun race after parallel"],
  ["r5", "11-measure-profile.md", "VP POC / VAH / VAL markers on profile"],
];

function slug(s) {
  return s.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42);
}

let n = 0;
for (const [rankTag, lane, job] of jobs) {
  const rank = Number(rankTag.slice(1));
  const id = `ST-${crypto.randomBytes(5).toString("hex")}`;
  const name = `${id}-${rankTag}-${slug(job)}.md`;
  const body = `---
id: ${id}
sev: P3
rank: ${rank}
lane: ${lane}
hours: 1-4
source: todos/${lane}
priority: defer-until-burn-order
phase: M0-deep
---

# JOB
${job}

# DONE WHEN
- Observable ship in paths owned by \`todos/${lane}\`
- \`npm run typecheck\` / relevant smoke green when code touched
- Catalog \`wire\` or honest already-true park

# TOUCH
- Prefer existing modules — no homemade chart engine

# BANS
- No TradingView cloud / accounts / brokers
- No homemade chart engine
- No Cursor Origin / secrets in commits
- One starter per turn — move this file to \`starters/_done/\`
`;
  fs.writeFileSync(path.join(openDir, name), body);
  n++;
}
console.log(`minted ${n}; open=${fs.readdirSync(openDir).filter((f) => f.startsWith("ST-")).length}`);
