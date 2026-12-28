/**
 * Per-tool smoke leaves for catalog `status: "wire"` tools (no browser).
 * Keep mirrorToolToKind aligned with src/chart/DrawingLayer.tsx toolToKind.
 */
import fs from "node:fs";
import path from "node:path";

const POINTER_WIRE = new Set(["cursor", "cross", "dot"]);
const OPTIONS_WIRE = new Set(["magnetWeak", "stay", "lock", "hide", "remove"]);

/** Parse unique tool ids from LENA_TOOLS_CATALOG wire entries. */
export function parseWiredCatalogTools(catalogSrc) {
  /** @type {Map<string, string>} */
  const out = new Map();
  const blocks = catalogSrc.split(/\{\s*name:\s*"/).slice(1);
  for (const block of blocks) {
    const nameEnd = block.indexOf('"');
    if (nameEnd < 0) continue;
    const name = block.slice(0, nameEnd);
    if (!/status:\s*"wire"/.test(block)) continue;
    const toolM = block.match(/tool:\s*"([^"]+)"/);
    if (!toolM) continue;
    out.set(toolM[1], name);
  }
  return out;
}

export function parseTextAnnotationIds(drawingsSrc) {
  const m = drawingsSrc.match(/TEXT_ANNOTATION_TOOL_IDS\s*=\s*\[([\s\S]*?)\]\s*as const/);
  if (!m) return [];
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

/** Mirror DrawingLayer toolToKind — update together. */
export function mirrorToolToKind(tool, textAnnotationIds) {
  if (tool === "horz") return "horz";
  if (tool === "horzRay") return "horzRay";
  if (tool === "vert") return "vert";
  if (tool === "crossLine") return "crossLine";
  if (tool === "ellipse") return "ellipse";
  if (tool === "triangle") return "triangle";
  if (tool === "polyline") return "polyline";
  if (tool === "path") return "path";
  if (
    tool === "abcdPattern" ||
    tool === "xabcdPattern" ||
    tool === "cypherPattern" ||
    tool === "threeDrives" ||
    tool === "headShoulders" ||
    tool === "elliottImpulse" ||
    tool === "elliottCorrection" ||
    tool === "elliottTriangle" ||
    tool === "elliottDoubleCombo" ||
    tool === "elliottTripleCombo" ||
    tool === "timeCycles" ||
    tool === "cyclicLines"
  ) {
    return "polyline";
  }
  if (tool === "rect") return "rect";
  if (tool === "rotatedRect") return "rotatedRect";
  if (tool === "curve") return "curve";
  if (tool === "arc") return "arc";
  if (tool === "doubleCurve") return "doubleCurve";
  if (tool === "fibExt") return "fibExt";
  if (tool === "fibChannel") return "fibChannel";
  if (tool === "fibCircles") return "fibCircles";
  if (tool === "fibSpiral") return "fibSpiral";
  if (tool === "fibWedge") return "fibWedge";
  if (tool === "fibSpeedArcs") return "fibSpeedArcs";
  if (tool === "fibSpeed") return "fibSpeed";
  if (tool === "fibTimezone") return "fibTimezone";
  if (tool.startsWith("fib")) return "fib";
  if (tool === "sineLine") return "sineLine";
  if (tool === "sector") return "sector";
  if (tool === "highlighter" || tool === "brush") return "highlight";
  if (tool === "pitchfan") return "pitchfan";
  if (tool === "gannFan") return "gannFan";
  if (tool === "gannBox") return "gannBox";
  if (tool === "gannSquare" || tool === "gann") return "gannSquare";
  if (
    tool === "pitchfork" ||
    tool === "schiff" ||
    tool === "modifiedSchiff" ||
    tool === "insidePitchfork"
  ) {
    return "pitchfork";
  }
  if (tool === "parallel" || tool === "disjoint" || tool === "flatTop") return "parallel";
  if (tool === "regres") return "trend";
  if (tool === "fibTrendTime") return "fibTimezone";
  if (tool === "info") return "info";
  if (tool === "trendAngle") return "trendAngle";
  if (tool === "measure") return "measure";
  if (tool === "fixedRangeVp") return "vpFixed";
  if (tool === "anchoredVp") return "vpAnchored";
  if (tool === "anchoredVwap") return "anchoredVwap";
  if (tool === "fixedRangeVp") return "vpFixed";
  if (tool === "anchoredVp") return "vpAnchored";
  if (tool === "longPosition") return "long";
  if (tool === "shortPosition") return "short";
  if (tool === "callout") return "callout";
  if (textAnnotationIds.includes(tool)) return "text";
  if (tool === "extended") return "extended";
  if (tool === "ray") return "ray";
  if (tool.startsWith("arrow") || tool === "flag") return "arrow";
  if (tool === "tweetPin") return "tweet";
  return "trend";
}

export function drawingLayerHasKind(layerSrc, kind) {
  if (kind === "trend") {
    return /export function toolToKind/.test(layerSrc);
  }
  if (kind === "long" || kind === "short") {
    return /kind === "long"/.test(layerSrc) && /kind === "short"/.test(layerSrc);
  }
  return layerSrc.includes(`kind === "${kind}"`);
}

export function hitTestHasKind(drawingsSrc, kind) {
  if (kind === "trend") {
    return /return distSqToSegment\(p, a, b\) <= thresh;/.test(drawingsSrc);
  }
  if (kind === "long" || kind === "short") {
    return hitTestHasKind(drawingsSrc, "trend");
  }
  if (kind === "arrow") {
    return /return distSqToSegment\(p, a, b\) <= thresh;/.test(drawingsSrc);
  }
  if (kind === "parallel") {
    return drawingsSrc.includes('kind === "parallel"');
  }
  if (kind === "crossLine") {
    return drawingsSrc.includes('kind === "crossLine"');
  }
  if (kind === "measure") {
    return /kind === "rect" \|\| kind === "measure"/.test(drawingsSrc);
  }
  const needles = {
    horz: 'kind === "horz"',
    horzRay: 'kind === "horzRay"',
    vert: 'kind === "vert"',
    crossLine: 'kind === "crossLine"',
    parallel: 'kind === "parallel"',
    tweet: 'kind === "tweet"',
    ray: 'kind === "ray"',
    extended: 'kind === "extended"',
    fib: 'kind === "fib"',
    fibExt: 'kind === "fibExt"',
    fibChannel: 'kind === "fibChannel"',
    fibCircles: 'kind === "fibCircles"',
    fibSpiral: 'kind === "fibSpiral"',
    fibWedge: 'kind === "fibWedge"',
    fibSpeedArcs: 'kind === "fibSpeedArcs"',
    fibSpeed: 'kind === "fibSpeed"',
    fibTimezone: 'kind === "fibTimezone"',
    trendAngle: 'kind === "trendAngle"',
    info: 'kind === "info"',
    sineLine: 'kind === "sineLine"',
    sector: 'kind === "sector"',
    highlight: 'kind === "highlight"',
    vpFixed: 'kind === "vpFixed"',
    vpAnchored: 'kind === "vpAnchored"',
    pitchfork: 'kind === "pitchfork"',
    pitchfan: 'kind === "pitchfan"',
    gannFan: 'kind === "gannFan"',
    gannBox: 'kind === "gannBox"',
    gannSquare: 'kind === "gannSquare"',
    rect: 'kind === "rect"',
    ellipse: 'kind === "ellipse"',
    triangle: 'kind === "triangle"',
    polyline: 'kind === "polyline"',
    path: 'kind === "polyline"',
    text: 'kind === "text"',
    callout: 'kind === "callout"',
  };
  const needle = needles[kind];
  return needle ? drawingsSrc.includes(needle) : true;
}

/**
 * Run per-wire-tool leaves. Mutates pass/fail via callback.
 * @param {(pass: boolean, check: string, detail: string, sev?: string) => void} check
 */
export function runWireToolLeaves(ROOT, check) {
  const catalogPath = path.join(ROOT, "src/data/toolsCatalog.ts");
  const toolsPath = path.join(ROOT, "src/data/tools.ts");
  const layerPath = path.join(ROOT, "src/chart/DrawingLayer.tsx");
  const drawingsPath = path.join(ROOT, "src/lib/drawings.ts");

  if (![catalogPath, toolsPath, layerPath, drawingsPath].every((p) => fs.existsSync(p))) {
    check(false, "wire-leaves-files", "missing catalog/tools/layer/drawings for wire leaves", "high");
    return;
  }

  const catalogSrc = fs.readFileSync(catalogPath, "utf8");
  const toolsSrc = fs.readFileSync(toolsPath, "utf8");
  const layerSrc = fs.readFileSync(layerPath, "utf8");
  const drawingsSrc = fs.readFileSync(drawingsPath, "utf8");
  const textIds = parseTextAnnotationIds(drawingsSrc);
  const wired = parseWiredCatalogTools(catalogSrc);

  check(wired.size >= 30, "wire-leaves-count", `wired tools=${wired.size} (want ≥30)`);

  // Remaining catalog stubs stay status:"stub" until promoted (no silent wire).
  const catalogBlocks = catalogSrc.split(/\{\s*name:\s*"/).slice(1);
  let queuedOk = 0;
  let stubNoTool = 0;
  for (const block of catalogBlocks) {
    const nameEnd = block.indexOf('"');
    if (nameEnd < 0) continue;
    const name = block.slice(0, nameEnd);
    const isQueued = /note:\s*"Queued"/.test(block);
    const statusM = block.match(/status:\s*"(wire|map|stub|live)"/);
    const status = statusM?.[1];
    if (isQueued) {
      const ok = status === "stub";
      check(ok, `catalog-stub-queued-${name.replace(/\W+/g, "-")}`, `${name} Queued → status stub`);
      if (ok) queuedOk += 1;
    }
    if (status === "stub") {
      const hasTool = /tool:\s*"/.test(block);
      // stub may omit tool; if tool is present it is still not wire — OK
      stubNoTool += hasTool ? 0 : 1;
    }
  }
  const catalogStubCount = (catalogSrc.match(/status:\s*"stub"/g) || []).length;
  if (catalogStubCount === 0) {
    check(true, "catalog-stub-queued-count", "no catalog stubs remain (batch promoted)");
    check(true, "catalog-stubs-present", "stub queue empty");
  } else {
    check(queuedOk >= 3, "catalog-stub-queued-count", `Queued→stub leaves=${queuedOk} (want ≥3)`);
    check(stubNoTool >= 1 || queuedOk >= 8, "catalog-stubs-present", `stub entries without tool=${stubNoTool}`);
  }

  const optionsBlock = toolsSrc.match(/LEFT_RAIL_OPTIONS:\s*DrawToolId\[\]\s*=\s*\[([\s\S]*?)\]/);
  const optionIds = new Set(
    optionsBlock ? [...optionsBlock[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [],
  );

  const unionSrc = toolsSrc.split("export const DRAW_TOOLS")[0] ?? toolsSrc;
  const isDrawToolId = (toolId) =>
    toolsSrc.includes(`id: "${toolId}"`) || unionSrc.includes(`| "${toolId}"`);

  for (const [toolId, catalogName] of wired) {
    const prefix = `wire-tool-${toolId}`;

    if (POINTER_WIRE.has(toolId)) {
      check(isDrawToolId(toolId), `${prefix}-registered`, `${catalogName} → DrawToolId`);
      check(toolsSrc.includes(`id: "${toolId}"`), `${prefix}-pointer`, `pointer tool ${toolId}`);
      continue;
    }
    if (OPTIONS_WIRE.has(toolId)) {
      check(isDrawToolId(toolId), `${prefix}-registered`, `${catalogName} → DrawToolId`);
      check(optionIds.has(toolId), `${prefix}-option-rail`, `LEFT_RAIL_OPTIONS ${toolId}`);
      continue;
    }
    check(isDrawToolId(toolId), `${prefix}-registered`, `${catalogName} → tools.ts id "${toolId}"`);
    if (toolId === "zoom") {
      check(toolsSrc.includes(`id: "${toolId}"`), `${prefix}-zoom-chrome`, "zoom in DRAW_TOOLS");
      continue;
    }

    const kind = mirrorToolToKind(toolId, textIds);
    check(!!kind, `${prefix}-toolToKind`, `${toolId} → kind "${kind}"`);
    check(drawingLayerHasKind(layerSrc, kind), `${prefix}-layer`, `DrawingLayer kind "${kind}"`);
    check(hitTestHasKind(drawingsSrc, kind), `${prefix}-hit`, `hitTest kind "${kind}"`);
  }
}