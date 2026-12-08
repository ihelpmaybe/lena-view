import fs from "node:fs";

const p = "bots/smoke-tool-leaves.mjs";
let c = fs.readFileSync(p, "utf8");
if (!c.includes('tool === "fibSpeed"')) {
  c = c.replace(
    'if (tool === "fibSpeedArcs") return "fibSpeedArcs";\n  if (tool.startsWith("fib")) return "fib";',
    'if (tool === "fibSpeedArcs") return "fibSpeedArcs";\n  if (tool === "fibSpeed") return "fibSpeed";\n  if (tool === "fibTimezone") return "fibTimezone";\n  if (tool.startsWith("fib")) return "fib";',
  );
  console.log("toolToKind smoke patched");
}
if (!c.includes("fibSpeed:")) {
  c = c.replace(
    "fibCircles: 'kind === \"fibCircles\"'",
    "fibCircles: 'kind === \"fibCircles\"',\n    fibSpeed: 'kind === \"fibSpeed\"',\n    fibTimezone: 'kind === \"fibTimezone\"',\n    fibSpeedArcs: 'kind === \"fibSpeedArcs\"'",
  );
  console.log("hitTest map patched");
}
fs.writeFileSync(p, c);

const catalog = "src/data/toolsCatalog.ts";
let cat = fs.readFileSync(catalog, "utf8");
cat = cat.replace(
  '{ name: "Fib Time Zone", group: "Fib/Gann", status: "map", tool: "fibTimezone" }',
  '{ name: "Fib Time Zone", group: "Fib/Gann", status: "wire", tool: "fibTimezone" }',
);
cat = cat.replace(
  '{ name: "Fib Speed Resistance Fan", group: "Fib/Gann", status: "map", tool: "fibSpeed" }',
  '{ name: "Fib Speed Resistance Fan", group: "Fib/Gann", status: "wire", tool: "fibSpeed" }',
);
fs.writeFileSync(catalog, cat);
console.log("catalog ok");
