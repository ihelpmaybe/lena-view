#!/usr/bin/env node
/**
 * Smoker Tools — crawls tweet-pin math, tools catalog, and package surface (no browser).
 */
import fs from "node:fs";
import path from "node:path";
import {
  ROOT,
  exitIfBlockingHighs,
  exitIfKnownFailFixture,
  markPass,
  readQueue,
  upsertFinding,
  writeQueue,
} from "./queue-lib.mjs";
import { runWireToolLeaves } from "./smoke-tool-leaves.mjs";

const BOT = "smokerTools";

/** Mirror of src/lib/tweetTime snowflake (keep in sync). */
const TW_EPOCH_MS = 1288834974657n;
function snowflakeToUnixSec(id) {
  const n = BigInt(id);
  return Math.floor(Number((n >> 22n) + TW_EPOCH_MS) / 1000);
}

function report(q, ok, check, detail, severity = "high") {
  if (ok) markPass(q, BOT, check);
  else
    upsertFinding(q, {
      bot: BOT,
      check,
      detail,
      severity,
    });
  return ok;
}

function main() {
  exitIfKnownFailFixture(BOT);
  const q = readQueue();
  q.bots.smokerTools = {
    status: "running",
    lastRun: new Date().toISOString(),
    found: 0,
    ok: 0,
  };
  writeQueue(q);

  let ok = 0;
  let fail = 0;
  const check = (pass, name, detail, sev) => {
    if (report(q, pass, name, detail, sev)) ok++;
    else fail++;
  };

  // Known tweet id → rough time window (snowflake layout is public)
  const sampleId = "1740000000000000000";
  const t = snowflakeToUnixSec(sampleId);
  check(t > 1_600_000_000 && t < 2_000_000_000, "snowflake-range", `t=${t}`);

  const tweetTimePath = path.join(ROOT, "src/lib/tweetTime.ts");
  check(fs.existsSync(tweetTimePath), "file-tweetTime", tweetTimePath);

  const catalogPath = path.join(ROOT, "src/data/toolsCatalog.ts");
  check(fs.existsSync(catalogPath), "file-toolsCatalog", catalogPath);
  if (fs.existsSync(catalogPath)) {
    const src = fs.readFileSync(catalogPath, "utf8");
    const entries = (src.match(/name:\s*"/g) || []).length;
    check(entries >= 90, "catalog-size", `entries≈${entries} (want ≥90)`);
    check(/tweetPin|Tweet \/ X pin/i.test(src), "catalog-tweet-pin", "Tweet pin in catalog");
  }

  const toolsPath = path.join(ROOT, "src/data/tools.ts");
  check(fs.existsSync(toolsPath), "file-tools", toolsPath);
  if (fs.existsSync(toolsPath)) {
    const src = fs.readFileSync(toolsPath, "utf8");
    check(/tweetPin/.test(src), "tools-tweetPin-id", "DrawToolId tweetPin");
  }

  const pack = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  check(pack.name === "lena-view", "package-name", pack.name);
  check(!!pack.exports?.["."], "package-exports-root", "exports['.']");
  check(!!pack.exports?.["./chart"], "package-exports-chart", "exports['./chart']");
  check(!!pack.exports?.["./styles.css"], "package-exports-css", "exports styles");

  const mustExist = [
    "src/chart/LenaChart.tsx",
    "src/chart/PriceScaleDock.tsx",
    "src/chart/chartDefaults.ts",
    "src/components/TweetPasteModal.tsx",
    "src/components/ToolsCatalogModal.tsx",
    "bots/smoke-server.mjs",
  ];
  for (const rel of mustExist) {
    check(fs.existsSync(path.join(ROOT, rel)), `file-${path.basename(rel)}`, rel);
  }

  const drawLayerPath = path.join(ROOT, "src/chart/DrawingLayer.tsx");
  const drawingsLibPath = path.join(ROOT, "src/lib/drawings.ts");
  check(fs.existsSync(drawLayerPath), "file-DrawingLayer", drawLayerPath);
  check(fs.existsSync(drawingsLibPath), "file-drawings-lib", drawingsLibPath);
  const lenaChartPath = path.join(ROOT, "src/chart/LenaChart.tsx");
  if (fs.existsSync(drawLayerPath)) {
    const dl = fs.readFileSync(drawLayerPath, "utf8");
    for (const token of ["horzRay", "extended", 'tool === "horzRay"', 'tool === "extended"']) {
      check(dl.includes(token), `p0-draw-${token.replace(/[^\w]+/g, "-")}`, `DrawingLayer ${token}`);
    }
    check(/kind === "vert"/.test(dl), "draw-vert-layer", "Vertical line render in DrawingLayer");
    check(/kind === "ellipse"/.test(dl), "draw-ellipse-layer", "Ellipse render in DrawingLayer");
    check(/tool === "ellipse"/.test(dl), "draw-ellipse-kind", "toolToKind ellipse");
    check(/kind === "polyline"/.test(dl), "draw-polyline-layer", "Polyline render in DrawingLayer");
    check(/tool === "polyline"/.test(dl), "draw-polyline-tool-map", "polyline in toolToKind");
    check(/kind === "text"/.test(dl), "draw-text-layer", "Text/note render in DrawingLayer");
    check(/kind === "measure"/.test(dl), "draw-measure-layer", "Date/Price Range measure in DrawingLayer");
    check(/measureRangeStats/.test(dl), "draw-measure-stats", "measureRangeStats in DrawingLayer");
    check(/isTextAnnotationTool/.test(dl), "draw-text-tool-kind", "toolToKind text annotations");
    check(/kind === "fibExt"/.test(dl), "draw-fibext-layer", "Fib Extension render in DrawingLayer");
    check(/tool === "fibExt"/.test(dl), "draw-fibext-kind", "toolToKind fibExt");
    check(/MeasureRangeNode/.test(dl), "draw-measure-node", "MeasureRangeNode render helper");
  }
  if (fs.existsSync(lenaChartPath)) {
    const lc = fs.readFileSync(lenaChartPath, "utf8");
    check(/vertSecondAnchor/.test(lc), "draw-vert-place", "vertSecondAnchor placement in LenaChart");
    check(/isOneClickDrawKind/.test(lc), "draw-one-click-helper", "isOneClickDrawKind in LenaChart");
    check(/isPolylineDrawKind/.test(lc), "draw-polyline-place", "polyline/path placement in LenaChart");
    check(/clickWasDrag/.test(lc), "draw-drag-cancel", "drag cancels accidental place in LenaChart");
    check(/isThreeClickDrawKind/.test(lc), "draw-fibext-place", "three-click fibExt in LenaChart");
    check(/isTextAnnotationTool/.test(lc), "draw-text-guard", "text annotation guard in LenaChart");
  }
  if (fs.existsSync(drawingsLibPath)) {
    const lib = fs.readFileSync(drawingsLibPath, "utf8");
    check(/P0_DRAW_TOOLS/.test(lib), "p0-draw-catalog-const", "P0_DRAW_TOOLS in lib/drawings.ts");
    check(/ONE_CLICK_DRAW_KINDS/.test(lib), "draw-one-click-kinds", "ONE_CLICK_DRAW_KINDS includes vert");
    check(/"vert"/.test(lib), "draw-vert-hit", "vert hit-test in lib/drawings.ts");
    check(/TWO_CLICK_SHAPE_KINDS/.test(lib) && /"ellipse"/.test(lib), "draw-ellipse-hit", "ellipse shape hit-test");
    check(/drawingLabel[\s\S]*Ellipse/.test(lib), "draw-ellipse-label", "drawingLabel Ellipse");
    check(/hitTestDrawing/.test(lib), "p0-draw-hit-test", "hitTestDrawing helper");
    check(/POLYLINE_DRAW_KINDS/.test(lib), "draw-polyline-kinds", "POLYLINE_DRAW_KINDS in lib/drawings.ts");
    check(/SESSION/.test(lib), "p0-draw-session-note", "session scope documented");
    check(/isTextAnnotationTool/.test(lib), "draw-text-annotation-tool", "TEXT_ANNOTATION_TOOL_IDS");
    check(/CLICK_DRAG_CANCEL_PX/.test(lib), "draw-click-drag-px", "click drag cancel threshold");
    check(/fibExtensionPrice/.test(lib), "draw-fibext-price", "fibExtensionPrice helper");
    check(/measureRangeStats/.test(lib), "draw-measure-range-stats", "measureRangeStats helper");
    check(/THREE_CLICK_DRAW_KINDS/.test(lib), "draw-three-click-kinds", "THREE_CLICK_DRAW_KINDS fibExt");
    check(/drawingLabel[\s\S]*Date \/ Price Range/.test(lib), "draw-measure-label", "drawingLabel measure");
  }
  if (fs.existsSync(catalogPath)) {
    const cat = fs.readFileSync(catalogPath, "utf8");
    check(/Vertical Line/.test(cat) && /tool: "vert"/.test(cat), "catalog-vertical-line", "Vertical Line wired in catalog");
    check(/name: "Ellipse"/.test(cat) && /tool: "ellipse"/.test(cat), "catalog-ellipse", "Ellipse wired in catalog");
    check(/name: "Polyline"/.test(cat) && /tool: "polyline"/.test(cat), "catalog-polyline", "Polyline wired in catalog");
    check(/name: "Path"/.test(cat) && /tool: "path"/.test(cat), "catalog-path", "Path wired in catalog");
    check(
      /Trend-Based Fib Extension/.test(cat) && /tool: "fibExt"/.test(cat),
      "catalog-fib-ext",
      "Fib Extension wired in catalog",
    );
    check(
      /Date and Price Range/.test(cat) && /tool: "measure"/.test(cat),
      "catalog-date-price-range",
      "Date and Price Range wired in catalog",
    );
  }

  const symbolColorPath = path.join(ROOT, "src/lib/symbolColor.ts");
  check(fs.existsSync(symbolColorPath), "file-symbolColor", symbolColorPath);
  if (fs.existsSync(symbolColorPath)) {
    const sc = fs.readFileSync(symbolColorPath, "utf8");
    check(/export function symbolColor/.test(sc), "symbol-color-fn", "symbolColor export");
  }
  const patternPath = path.join(ROOT, "src/lib/patternTools.ts");
  check(fs.existsSync(patternPath), "file-patternTools", patternPath);
  if (fs.existsSync(patternPath)) {
    const pt = fs.readFileSync(patternPath, "utf8");
    check(/abcdPattern/.test(pt) && /xabcdPattern/.test(pt), "pattern-tools-ids", "pattern tool ids");
    check(/encodePatternDrawingText/.test(pt), "pattern-encode", "pattern encode helper");
  }
  if (fs.existsSync(catalogPath)) {
    const cat2 = fs.readFileSync(catalogPath, "utf8");
    check(/name: "ABCD Pattern"/.test(cat2) && /tool: "abcdPattern"/.test(cat2), "catalog-abcd", "ABCD wired");
    check(/name: "XABCD Pattern"/.test(cat2) && /tool: "xabcdPattern"/.test(cat2), "catalog-xabcd", "XABCD wired");
    check(
      /Head and Shoulders/.test(cat2) && /tool: "headShoulders"/.test(cat2),
      "catalog-head-shoulders",
      "H&S wired",
    );
  }

  runWireToolLeaves(ROOT, check);

  q.bots.smokerTools = {
    status: fail ? "fail" : "pass",
    lastRun: new Date().toISOString(),
    found: fail,
    ok,
  };
  writeQueue(q);
  const policyCode = exitIfBlockingHighs(q, { bot: BOT, label: "smokerTools" });
  console.log(`Smoker Tools: ${ok} pass / ${fail} fail`);
  process.exit(fail || policyCode ? 1 : 0);
}

main();
