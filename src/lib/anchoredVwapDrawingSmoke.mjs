import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "vite";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const load = (p) => server.ssrLoadModule(p);
  const engine = await load("/src/chart/lenaChartDrawEngine.ts");
  const { DrawingLayer } = await load("/src/chart/DrawingLayer.tsx");
  const { anchoredVwapDrawingPoints, vwapAnchorIndex } = await load("/src/lib/anchoredVwapDrawing.ts");
  const { anchoredVwap } = await load("/src/lib/indicatorsCore.ts");
  const lib = await load("/src/lib/drawings.ts");
  const clipboard = await load("/src/lib/drawingClipboard.ts");
  const { LENA_TOOLS_CATALOG } = await load("/src/data/toolsCatalog.ts");
  const { DRAW_TOOLS } = await load("/src/data/tools.ts");
  const { decimateDrawingsForViewport } = await load("/src/chart/overlayDecimate.ts");

  const prices = [300, 100, 120, 140, 160, 180];
  const volumes = [100, 1, 3, 0, 4, 2];
  const bars = prices.map((p, i) => ({
    time: 1000 + i * 100, open: p, high: p + 3, low: p - 3, close: p, volume: volumes[i],
  }));
  const chart = {
    timeScale: () => ({
      timeToCoordinate: (t) => {
        const i = bars.findIndex((b) => b.time === t);
        return i < 0 ? null : i * 50;
      },
      coordinateToTime: (x) => {
        const i = Math.floor(x / 50);
        return 1000 + i * 100;
      },
      logicalToCoordinate: (i) => i * 50,
      coordinateToLogical: (x) => x / 50,
      getVisibleLogicalRange: () => ({ from: 0, to: 6 }),
      width: () => 500,
    }),
    chartElement: () => ({
      clientWidth: 500, clientHeight: 400,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 400 }),
    }),
    panes: () => [{ getHeight: () => 400 }],
  };
  const series = { priceToCoordinate: (p) => 400 - p, coordinateToPrice: (y) => 400 - y };

  assert.ok(DRAW_TOOLS.some((t) => t.id === "anchoredVwap"));
  assert.equal(LENA_TOOLS_CATALOG.find((e) => e.name === "Anchored VWAP")?.tool, "anchoredVwap");
  assert.match(fs.readFileSync("src/components/LeftToolbar.tsx", "utf8"), /measure: \[[^\]]*"anchoredVwap"/);
  assert.equal(engine.toolToKind("anchoredVwap"), "anchoredVwap");

  function click(index, overrides = {}) {
    const added = [];
    const tools = [];
    const props = {
      tool: "anchoredVwap", bars, drawings: [], magnet: "off",
      onAddDrawing: (d) => added.push(d),
      onToolChange: (t) => tools.push(t),
      ...overrides,
    };
    const ui = { setPending() {}, setDraftScreen() {}, setHint() {} };
    const refs = {
      propsRef: { current: props }, pendingRef: { current: null }, displayBarsRef: { current: bars },
    };
    const prep = engine.prepareChartClick(
      chart, series, refs, "anchoredVwap",
      { point: { x: index * 50, y: 100 }, time: 1000 + index * 100, seriesData: new Map() },
      null, ui,
    );
    if (prep) {
      engine.finishChartClick(prep.curP, bars, null, "anchoredVwap", prep.kind, prep.kind, prep.pt, ui, {
        oneClick: false, poly: false, threeClick: false,
      });
    }
    return { added, tools };
  }

  const { added, tools } = click(1);
  assert.equal(added.length, 1);
  const d = added[0];
  assert.equal(d.kind, "anchoredVwap");
  assert.equal(d.a.time, 1100);
  assert.deepEqual(tools, ["cursor"]);
  assert.deepEqual(click(2, { stayInDrawing: true }).tools, []);
  assert.equal(click(1, { lockDrawings: true }).added.length, 0);
  assert.equal(click(8).added.length, 0);

  const values = anchoredVwapDrawingPoints(bars, d.a);
  assert.deepEqual(values.map((v) => v.value), [100, 115, 115, 137.5, 146]);
  assert.deepEqual(values, anchoredVwap(bars, 1));
  assert.equal(anchoredVwapDrawingPoints(bars.slice(0, 3), d.a).length, 2);
  assert.deepEqual(anchoredVwapDrawingPoints(bars.slice(0, 1), d.a), []);
  assert.equal(vwapAnchorIndex(bars, 1120), 1);
  assert.equal(vwapAnchorIndex(bars, 1180), 2);
  assert.equal(vwapAnchorIndex([], 1000), -1);

  const render = (drawings, selectedId = null, data = bars) =>
    renderToStaticMarkup(React.createElement(DrawingLayer, {
      chart, series, bars: data, drawings, draft: null, selectedId,
      placing: false, version: 0, onSelect() {}, onContextMenu() {},
    }));
  const html = render([{ ...d, color: "#123456", lineStyle: "dashed" }]);
  assert.match(html, /data-drawing-kind="anchoredVwap"/);
  assert.match(html, /points="50,300 100,285 150,285 200,262.5 250,254"/);
  assert.match(html, /stroke="#123456"/);
  assert.match(html, /stroke-dasharray="8 5"/);
  assert.match(render([d], d.id), /stroke-dasharray="3 3"/);
  assert.doesNotMatch(render([{ ...d, hidden: true }]), /data-drawing-kind="anchoredVwap"/);

  const pick = (drawing, x, y) =>
    lib.pickDrawingAt([drawing], x, y, (item) => engine.projectDrawingToScreen(chart, series, bars, item));
  assert.equal(pick(d, 125, 285), d.id);
  assert.equal(pick(d, 50, 300), d.id);
  assert.equal(pick(d, 125, 100), null);
  assert.equal(pick(d, 0, 100), null);

  const moved = lib.offsetDrawing(d, 200, 10);
  assert.deepEqual(anchoredVwapDrawingPoints(bars, moved.a).map((v) => v.value), [160, 500 / 3]);
  const last = click(5).added[0];
  assert.equal(pick(last, 250, 220), last.id);
  assert.match(render([last]), /<circle cx="250" cy="220"/);

  const zero = bars.map((b) => ({ ...b, volume: 0 }));
  assert.deepEqual(anchoredVwapDrawingPoints(zero, d.a), []);
  assert.match(render([d], null, zero), /Anchored VWAP/);

  const restored = clipboard.parseDrawingClipboardJson(clipboard.drawingsToClipboardJson([d]));
  assert.equal(restored[0].kind, "anchoredVwap");
  assert.equal(lib.drawingLabel("anchoredVwap"), "Anchored VWAP");

  const spaced = bars.map((b, i) => ({ ...b, time: 1000 + i * 10000 }));
const spacedDrawing = {
  ...d,
  a: { ...d.a, time: spaced[0].time },
  b: { ...d.b, time: spaced[0].time },
};
assert.equal(decimateDrawingsForViewport([spacedDrawing], spaced, { from: 2, to: 5 }, 1).length, 1);
assert.equal(
  decimateDrawingsForViewport([{ ...spacedDrawing, kind: "trend" }], spaced, { from: 2, to: 5 }, 1).length,
  0,
);
  console.log("anchoredVwapDrawingSmoke: OK");
} finally {
  await server.close();
}
