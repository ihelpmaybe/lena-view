import fs from "node:fs";
const p = "src/chart/LenaChart.tsx";
let c = fs.readFileSync(p, "utf8");
const before = c.length;
c = c.replace(
  /import \{ closePriceAtTime \} from "\.\.\/lib\/deskCrosshairLink";\r?\n/g,
  "",
);
fs.writeFileSync(p, c);
console.log("stripped", before - c.length);
