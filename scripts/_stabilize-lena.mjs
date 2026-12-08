import fs from "node:fs";

const p = "src/chart/LenaChart.tsx";
let c = fs.readFileSync(p, "utf8");

if (!c.includes('from "./patchMainSeriesStyle"')) {
  c = c.replace(
    'import { chartPointForPlacement',
    'import { patchMainSeriesStyle } from "./patchMainSeriesStyle";\nimport { chartPointForPlacement',
  );
  console.log("added patchMainSeriesStyle import");
}

if (
  c.includes('from "./volumeProfileDrawings"') &&
  !c.includes("profileBinsForDrawing")
) {
  c = c.replace(
    'import { VolumeProfileDrawingOverlays } from "./volumeProfileDrawings";',
    'import { profileBinsForDrawing, VolumeProfileDrawingOverlays } from "./volumeProfileDrawings";',
  );
  console.log("added profileBinsForDrawing import");
}

if (!c.includes("<SessionVolumeProfileOverlay")) {
  c = c.replace(
    /import \{ SessionVolumeProfileOverlay \} from "\.\/SessionVolumeProfileOverlay";\r?\n/,
    "",
  );
  console.log("dropped SessionVP import");
}

c = c.replace(/\n\s*anchoredVolumeProfileBins,/g, "");
c = c.replace(/\n\s*sessionVolumeProfileBins,/g, "");

const applyBlock = `prevStyleRef.current = props.chartStyle;
    mainRef.current.applyOptions({
      lastValueVisible: lastPriceLine,
      priceLineVisible: lastPriceLine,
    });`;
const applySafe = `prevStyleRef.current = props.chartStyle;
    const styled = mainRef.current;
    if (styled) {
      styled.applyOptions({
        lastValueVisible: lastPriceLine,
        priceLineVisible: lastPriceLine,
      });
    }`;
if (c.includes(applyBlock)) {
  c = c.replace(applyBlock, applySafe);
  console.log("null-safe applyOptions");
}

fs.writeFileSync(p, c);
console.log("lena chart ok", c.length);

const dock = "src/chart/PriceScaleDock.tsx";
let d = fs.readFileSync(dock, "utf8");
d = d.replace("sessionVolumeProfile: _sessionVolumeProfile", "sessionVolumeProfile");
d = d.replace(/void _sessionVolumeProfile;[^\n]*\r?\n\s*/g, "");
if (
  /sessionVolumeProfile,/.test(d) &&
  !d.includes("void sessionVolumeProfile")
) {
  d = d.replace("}: Props) {", "}: Props) {\n  void sessionVolumeProfile;");
  console.log("void sessionVolumeProfile");
}
fs.writeFileSync(dock, d);
console.log("dock ok");
