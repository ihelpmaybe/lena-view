import fs from "node:fs";

const chartPath = "src/chart/LenaChart.tsx";
let c = fs.readFileSync(chartPath, "utf8");

if (!c.includes("prevStyleRef")) {
  c = c.replace(
    'const viewportKeyRef = useRef("");',
    'const prevStyleRef = useRef(props.chartStyle);\n  const viewportKeyRef = useRef("");',
  );
  console.log("restored prevStyleRef");
}

fs.writeFileSync(chartPath, c);

const patchPath = "src/chart/patchMainSeriesStyle.ts";
let p = fs.readFileSync(patchPath, "utf8");
p = p.replace(
  `import {
  AreaSeries,
  BarSeries,
  BaselineSeries,
  CandlestickSeries,
  LineSeries,
  LineType,
  type IChartApi,
  type ISeriesApi,
} from "lightweight-charts";`,
  `import {
  LineType,
  type IChartApi,
  type ISeriesApi,
} from "lightweight-charts";`,
);
fs.writeFileSync(patchPath, p);
console.log("cleaned patch imports");
