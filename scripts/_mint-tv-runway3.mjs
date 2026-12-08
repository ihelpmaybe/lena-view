import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const openDir = "starters/open";
const doneDir = "starters/_done";
const parkDir = "starters/_already_true";
fs.mkdirSync(openDir, { recursive: true });

const jobs = [
  // Rank 3–4 — hard TV-parity drawings / indicators
  ["r3", "02-tools.md", "Elliott Impulse 1-2-3-4-5 polyline draw + labels"],
  ["r3", "02-tools.md", "Elliott Correction ABC polyline draw + labels"],
  ["r3", "02-tools.md", "Head and Shoulders pattern 7-point guide"],
  ["r3", "02-tools.md", "ABCD pattern 4-point ratios overlay"],
  ["r3", "02-tools.md", "XABCD harmonic pattern ratios overlay"],
  ["r3", "02-tools.md", "Cypher pattern ratios overlay"],
  ["r3", "02-tools.md", "Three Drives pattern overlay"],
  ["r3", "08-indicators.md", "Ichimoku Cloud overlay (Tenkan Kijun SpanA SpanB)"],
  ["r3", "08-indicators.md", "Bollinger Bands overlay with period/stdDev"],
  ["r3", "08-indicators.md", "Parabolic SAR dots on price pane"],
  ["r3", "08-indicators.md", "Keltner Channel overlay"],
  ["r3", "08-indicators.md", "Donchian Channel overlay"],
  ["r4", "02-tools.md", "Long Position risk-reward box editable R multiples"],
  ["r4", "02-tools.md", "Short Position risk-reward box editable R multiples"],
  ["r4", "02-tools.md", "Brush freehand stroke width + opacity"],
  ["r4", "02-tools.md", "Highlighter freehand semi-transparent"],
  ["r4", "02-tools.md", "Time Cycles equal-interval vertical guides"],
  ["r4", "02-tools.md", "Cyclic Lines from two anchors"],
  ["r4", "02-tools.md", "Gann Square fixed aspect price-time"],
  ["r4", "02-tools.md", "Measure tool delta price percent bars readout"],
  ["r4", "08-indicators.md", "Pivot Points Classic daily levels"],
  ["r4", "08-indicators.md", "Supertrend overlay flip markers"],
  ["r4", "08-indicators.md", "Chaikin Money Flow separate pane"],
  ["r4", "08-indicators.md", "Momentum oscillator separate pane"],
  ["r4", "08-indicators.md", "Ultimate Oscillator separate pane"],
  // Rank 5 — chrome / properties / TV desk feel
  ["r5", "03-chrome.md", "Drawing properties panel stroke width style extend"],
  ["r5", "03-chrome.md", "Go-to-date / go-to-bar jump dialog"],
  ["r5", "03-chrome.md", "Indicator inputs modal period/source edit"],
  ["r5", "03-chrome.md", "Price line alert drag from scale"],
  ["r5", "03-chrome.md", "Chart style Hollow candles"],
  ["r5", "03-chrome.md", "Chart style Heikin Ashi series"],
  ["r5", "03-chrome.md", "Chart style Baseline"],
  ["r5", "03-chrome.md", "Session color background RTH vs ETH"],
  ["r5", "01-chart.md", "Multi-timeframe overlay higher-TF candles ghost"],
  ["r5", "01-chart.md", "Price scale invert + percentage together polish"],
  ["r5", "10-replay-alerts.md", "Alert log panel with local history"],
  ["r5", "10-replay-alerts.md", "Replay autoplay speeds 1x 2x 5x 10x"],
  // Rank 6 — package / data / polish
  ["r6", "06-data.md", "CSV BarFeed import drop zone"],
  ["r6", "06-data.md", "Interval 3m 45m 2H 6H 8H map table"],
  ["r6", "06-data.md", "Mock websocket tick feeder for live"],
  ["r6", "03-chrome.md", "News panel honest local stub feed"],
  ["r6", "03-chrome.md", "Calendar panel honest local stub"],
  ["r6", "03-chrome.md", "Ideas panel honest local stub"],
  ["r6", "12-performance.md", "Indicator worker for Bollinger Ichimoku"],
  ["r6", "05-package.md", "Drawing export import JSON clipboard"],
];

function alreadyCovered(slugPart) {
  const dirs = [doneDir, parkDir, openDir];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (f.toLowerCase().includes(slugPart.toLowerCase().slice(0, 28))) return true;
    }
  }
  return false;
}

function slug(s) {
  return s.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42);
}

let n = 0;
let skipped = 0;
for (const [rankTag, lane, job] of jobs) {
  const s = slug(job);
  if (alreadyCovered(s)) {
    skipped++;
    continue;
  }
  const rank = Number(rankTag.slice(1));
  const id = `ST-${crypto.randomBytes(5).toString("hex")}`;
  const name = `${id}-${rankTag}-${s}.md`;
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
- Lightweight Charts only for series; drawings stay SVG overlays

# BANS
- No TradingView cloud / accounts / brokers
- No homemade chart engine
- No Cursor Origin / secrets in commits
- One starter per turn — move this file to \`starters/_done/\`
`;
  fs.writeFileSync(path.join(openDir, name), body);
  n++;
}
console.log(
  `minted ${n}; skipped ${skipped}; open=${fs.readdirSync(openDir).filter((f) => f.startsWith("ST-")).length}`,
);
