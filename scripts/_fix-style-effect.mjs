import fs from "node:fs";

const p = "src/chart/LenaChart.tsx";
let c = fs.readFileSync(p, "utf8");

c = c.replace(
  /import \{ patchMainSeriesStyle \} from "\.\/patchMainSeriesStyle";\r?\n/g,
  "",
);

const re =
  /const prevStyle = prevStyleRef\.current;[\s\S]*?mainRef\.current = main;\s*\}/;
if (re.test(c)) {
  c = c.replace(
    re,
    `const main = restyleMainSeries(
      chartRef.current,
      { bars: props.bars, chartStyle: props.chartStyle, interval: props.interval, sessionBreaks },
      mainRef.current,
    );
    mainRef.current = main;`,
  );
  console.log("replaced patch/restyle branch");
} else if (c.includes("patchMainSeriesStyle(")) {
  console.error("still has patch call but regex missed");
  process.exit(1);
} else {
  console.log("no patch branch");
}

// Drop prevStyleRef decl if unused
if (c.includes("prevStyleRef") && !c.includes("prevStyleRef.current")) {
  c = c.replace(/^\s*const prevStyleRef = useRef[^;]+;\r?\n/m, "");
  console.log("dropped prevStyleRef");
}

fs.writeFileSync(p, c);
console.log("done");
