import fs from "node:fs";

const p = "src/lib/drawings.ts";
let c = fs.readFileSync(p, "utf8");

// Remove first fibSpeedFanSegments (angle-span) + fibTimezoneScreenXs if duplicate later
const firstFan =
  /\/\*\* Fib speed resistance fan — rays from A through Fib angle splits toward B\. \*\/\r?\nexport function fibSpeedFanSegments\([\s\S]*?\n\}\r?\n\r?\n\/\*\* Fib time zones — vertical rails[\s\S]*?\n\}\r?\n\r?\n/;
if (firstFan.test(c)) {
  c = c.replace(firstFan, "");
  console.log("removed first fan+timezone helpers");
}

// Deduplicate consecutive fibTimezone / fibSpeed hit blocks — keep first of each pair after cleanup
const dupTz =
  /if \(kind === "fibTimezone"\) \{\r?\n    for \(const x of fibTimezoneScreenXs[\s\S]*?return distSqToSegment\(p, a, b\) <= thresh;\r?\n  \}\r?\n  if \(kind === "fibTimezone"\) \{\r?\n    for \(const lx of fibTimezoneScreenLineXs[\s\S]*?return distSqToSegment\(p, a, b\) <= thresh;\r?\n  \}\r?\n/;
if (dupTz.test(c)) {
  c = c.replace(
    dupTz,
    `if (kind === "fibTimezone") {
    const xs = typeof fibTimezoneScreenLineXs === "function"
      ? fibTimezoneScreenLineXs(a, b)
      : fibTimezoneScreenXs(a, b);
    for (const lx of xs) {
      if (Math.abs(p.x - lx) <= HIT_PX) return true;
    }
    return distSqToSegment(p, a, b) <= thresh;
  }
`,
  );
  console.log("deduped timezone hits");
}

const dupSpeed =
  /if \(kind === "fibSpeed"\) \{\r?\n    for \(const \[f0, f1\] of fibSpeedFanSegments\(a, b\)\) \{\r?\n      if \(distSqToSegment\(p, f0, f1\) <= thresh\) return true;\r?\n    \}\r?\n    return distSqToSegment\(p, a, b\) <= thresh;\r?\n  \}\r?\n  if \(kind === "fibSpeed"\) \{\r?\n    for \(const \[f0, f1\] of fibSpeedFanSegments\(a, b\)\) \{\r?\n      if \(distSqToSegment\(p, f0, f1\) <= thresh\) return true;\r?\n    \}\r?\n    return distSqToSegment\(p, a, b\) <= thresh;\r?\n  \}\r?\n/;
if (dupSpeed.test(c)) {
  c = c.replace(
    dupSpeed,
    `if (kind === "fibSpeed") {
    for (const [f0, f1] of fibSpeedFanSegments(a, b)) {
      if (distSqToSegment(p, f0, f1) <= thresh) return true;
    }
    return distSqToSegment(p, a, b) <= thresh;
  }
`,
  );
  console.log("deduped speed hits");
}

fs.writeFileSync(p, c);

// Ensure DrawingKind has trendAngle + info
const tPath = "src/chart/types.ts";
let t = fs.readFileSync(tPath, "utf8");
if (!t.includes('| "trendAngle"')) {
  t = t.replace('| "tweet";', '| "trendAngle"\n  | "info"\n  | "tweet";');
  fs.writeFileSync(tPath, t);
  console.log("added trendAngle/info kinds");
}

// Ensure fibTimezoneScreenXs exists if only LineXs remains
let d = fs.readFileSync(p, "utf8");
if (!d.includes("export function fibTimezoneScreenXs") && d.includes("fibTimezoneScreenLineXs")) {
  d = d.replace(
    "export function fibTimezoneScreenLineXs",
    `export function fibTimezoneScreenXs(a: ScreenPoint, b: ScreenPoint): number[] {
  return fibTimezoneScreenLineXs(a, b);
}

export function fibTimezoneScreenLineXs`,
  );
  // that would recurse - better alias after definition
}
if (!d.includes("export function fibTimezoneScreenXs")) {
  // look for LineXs and add alias after it
  d = d.replace(
    /(export function fibTimezoneScreenLineXs\([\s\S]*?\n\}\r?\n)/,
    `$1
export function fibTimezoneScreenXs(a: ScreenPoint, b: ScreenPoint): number[] {
  return fibTimezoneScreenLineXs(a, b);
}
`,
  );
  fs.writeFileSync(p, d);
  console.log("alias fibTimezoneScreenXs");
}

console.log("done");
