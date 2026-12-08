import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const openDir = "starters/open";
fs.mkdirSync(openDir, { recursive: true });

/** @type {{ job: string, rank: number, lane: string, sev?: string }[]} */
const jobs = [
  { job: "Fib Extension — verify three-click fibExt wire + smoke leaf", rank: 5, lane: "02-tools-fib-patterns.md", sev: "P2" },
  { job: "Fib Time Zone — promote catalog map→wire", rank: 5, lane: "02-tools-fib-patterns.md", sev: "P2" },
  { job: "Fib Speed Resistance Fan — promote fibSpeed map→wire", rank: 5, lane: "02-tools-fib-patterns.md", sev: "P2" },
  { job: "Trend Angle tool — map→wire with angle readout", rank: 5, lane: "02-tools.md", sev: "P2" },
  { job: "Info Line tool — map→wire (price/time delta)", rank: 5, lane: "02-tools.md", sev: "P2" },
  { job: "Curve / Arc / Double Curve shapes — map→wire", rank: 5, lane: "02-tools.md", sev: "P3" },
  { job: "Rotated Rectangle — true rotate (not axis-aligned map)", rank: 5, lane: "02-tools.md", sev: "P3" },
  { job: "Interval remap table leaf smoke (1m/5m/1H/1D) in feeds/intervals", rank: 6, lane: "06-data.md", sev: "P3" },
  { job: "Optional CSS tokens file for host theming", rank: 6, lane: "05-package.md", sev: "P3" },
  { job: "Forecast / Projection / Ghost Feed stubs → honest map docs or thin wire", rank: 7, lane: "02-tools.md", sev: "P3" },
  { job: "Price Label / Signpost / Anchored Text annotation polish", rank: 5, lane: "02-tools.md", sev: "P3" },
  { job: "Icon / Emoji / Sticker annotation glyphs (local SVG set)", rank: 7, lane: "02-tools.md", sev: "P3" },
  { job: "Object tree filter + hide/lock per drawing kind", rank: 6, lane: "03-chrome.md", sev: "P3" },
  { job: "Compare symbol color legend drag-reorder persist", rank: 6, lane: "03-chrome.md", sev: "P3" },
  { job: "Session breaks + overnight gap visual polish", rank: 6, lane: "01-chart.md", sev: "P3" },
  { job: "Crosshair magnet OHLC readout chip polish", rank: 6, lane: "01-chart.md", sev: "P3" },
  { job: "Drawing templates save/load localStorage pack", rank: 6, lane: "03-chrome.md", sev: "P3" },
  { job: "Multi-layout 2×2 desk panes sync crosshair", rank: 7, lane: "01-chart.md", sev: "P3" },
  { job: "Watchlist column: last / chg% from BarFeed", rank: 6, lane: "06-data.md", sev: "P3" },
  { job: "Export chart PNG snapshot (dom-to-image or canvas)", rank: 6, lane: "05-package.md", sev: "P3" },
];

function slug(s) {
  return s
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

let minted = 0;
for (const j of jobs) {
  const id = `ST-${crypto.randomBytes(5).toString("hex")}`;
  const name = `${id}-r${j.rank}-${slug(j.job)}.md`;
  const body = `---
id: ${id}
sev: ${j.sev ?? "P3"}
rank: ${j.rank}
lane: ${j.lane}
hours: 1-4
source: todos/${j.lane}
priority: defer-until-burn-order
phase: M0-deep
---

# JOB
${j.job}

# DONE WHEN
- Observable ship in paths owned by \`todos/${j.lane}\`
- \`npm run typecheck\` / relevant smoke green when code touched
- Catalog status \`wire\` (or honest already-true note) for any tool this job owns

# TOUCH
- See \`todos/${j.lane}\` for owner paths and neighboring leaves
- Prefer wrap + existing drawings/indicator modules — no homemade chart engine

# BANS
- No TradingView cloud / accounts / brokers
- No homemade chart engine
- No Cursor Origin / secrets in commits
- One starter per turn — move this file to \`starters/_done/\`
`;
  fs.writeFileSync(path.join(openDir, name), body);
  minted++;
  console.log("minted", name);
}
console.log(`minted ${minted}; open=${fs.readdirSync(openDir).filter((f) => f.startsWith("ST-")).length}`);
