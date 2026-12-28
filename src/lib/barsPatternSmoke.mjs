#!/usr/bin/env node
import assert from "node:assert/strict";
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
  const ghost = await load("/src/lib/ghostCandles.ts");
  const handlers = await load("/src/chart/lenaChartDrawingHandlers.ts");
  const engine = await load("/src/chart/lenaChartDrawEngine.ts");
  const { DrawingLayer } = await load("/src/chart/DrawingLayer.tsx");
  const clipboard = await load("/src/lib/drawingClipboard.ts");
  const { pickDrawingAt, offsetDrawing, drawingLabel } = await load("/src/lib/drawings.ts");

  const bars = Array.from({ length: 10 }, (_, i) => ({
    time: 1000 + i * 100,
    open: 100 + i,
    high: 103 + i,
    low: 98 + i,
    close: i % 2 === 0 ? 102 + i : 99 + i,
    volume: 10,
  }));
  let range = { from: 0, to: 12 };
  const chart = {
    timeScale: () => ({
      timeToCoordinate: (t) => {
        const i = bars.findIndex((b) => b.time === t);
        return i < 0 ? null : i * 10;
      },
      coordinateToTime: (x) => bars[Math.round(x / 10)]?.time ?? null,
      logicalToCoordinate: (i) => i * 10,
      coordinateToLogical: (x) => x / 10,
      getVisibleLogicalRange: () => range,
      setVisibleLogicalRange: (r) => { range = r; },
    }),
    chartElement: () => ({
      clientWidth: 300,
      clientHeight: 300,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300 }),
    }),
    panes: () => [{ getHeight: () => 300 }],
  };
  const series = {
    priceToCoordinate: (p) => 300 - p,
    coordinateToPrice: (y) => 300 - y,
  };

  const captured = ghost.captureBarsPattern(
    bars,
    { time: 1300, price: 0 },
    { time: 1100, price: 0 },
  );
  assert.deepEqual(
    captured.candles.map((c) => [c.open, c.high, c.low, c.close]),
    bars.slice(1, 4).map((b) => [b.open, b.high, b.low, b.close]),
  );
  assert.equal(ghost.captureBarsPattern([], { time: 0, price: 0 }, { time: 1, price: 0 }), null);

  let pending = null;
  let draft = null;
  const added = [];
  const ui = {
    setPending: (v) => { pending = v; },
    setDraftScreen: (v) => { draft = v; },
    setHint: () => {},
  };
  let tool = "barsPattern";
  const props = {
    tool,
    bars,
    drawings: [],
    magnet: "off",
    replay: { enabled: true, hideFuture: true, cursor: 9 },
    onAddDrawing: (d) => added.push(d),
    onToolChange: (t) => { tool = t; },
  };
  const refs = {
    propsRef: { current: props },
    pendingRef: { current: null },
    displayBarsRef: { current: bars },
    chartRef: { current: chart },
    mainRef: { current: series },
    dragRef: { current: null },
  };
  function click(index, price) {
    refs.pendingRef.current = pending;
    const x = index * 10;
    const y = 300 - price;
    const time = bars[index]?.time;
    const prep = engine.prepareChartClick(
      chart, series, refs, "barsPattern",
      { point: { x, y }, ...(time != null ? { time } : {}), seriesData: new Map() },
      null, ui,
    );
    assert.ok(prep, `click at ${index} should be accepted`);
    const wrapped = engine.withFutureViewport(chart, bars, prep.curP, ui);
    engine.finishChartClick(
      wrapped.props, bars, pending, "barsPattern", prep.kind, prep.kind, prep.pt, wrapped.ui,
      { oneClick: false, poly: false, threeClick: false },
    );
  }

  click(1, 101);
  click(3, 103);
  assert.equal(pending.points.length, 2);
  assert.ok(range.to >= 13, "viewport reveals space for the copied bars");

  const future = ghost.futureChartPoint(chart, series, { x: 110, y: 180 }, bars);
  assert.deepEqual(future, { time: 2100, price: 120 });
  const preview = handlers.buildDraftScreenPreview(
    chart, series, props, bars, pending, { x: 110, y: 180 }, future.time, future,
  );
  assert.equal(preview.barsPattern.candles.length, 3);

  click(11, 120);
  assert.equal(added.length, 1);
  assert.equal(pending, null);
  assert.equal(draft, null);
  assert.equal(tool, "cursor");
  const d = added[0];
  assert.equal(d.kind, "barsPattern");
  assert.equal(drawingLabel(d.kind, d.text), "Bars Pattern");
  assert.equal(d.a.time, 2100);
  assert.equal(d.b.time, 2300);

  const positioned = ghost.positionBarsPattern(d.barsPattern, d.a, bars);
  assert.deepEqual(positioned[0], { time: 2100, open: 120, high: 123, low: 118, close: 119 });

  const render = (drawings, draftScreen = null) =>
    renderToStaticMarkup(React.createElement(DrawingLayer, {
      chart, series, bars, drawings, draft: draftScreen, selectedId: null,
      placing: false, version: 0, onSelect() {}, onContextMenu() {},
    }));
  assert.equal((render([d]).match(/data-ghost-candle=/g) ?? []).length, 3);
  assert.equal((render([], preview).match(/data-ghost-candle=/g) ?? []).length, 3);

  const moved = offsetDrawing(d, 100, 5);
  assert.equal(ghost.positionBarsPattern(moved.barsPattern, moved.a, bars)[0].time, 2200);
  assert.equal(ghost.positionBarsPattern(moved.barsPattern, moved.a, bars)[0].open, 125);

  const project = (drawing) => handlers.projectDrawingToScreen(chart, series, bars, drawing);
  assert.equal(pickDrawingAt([d], 120, 300 - 121, project), d.id);
  assert.equal(pickDrawingAt([d], 250, 10, project), null);

  const restored = clipboard.parseDrawingClipboardJson(clipboard.drawingsToClipboardJson([d]));
  assert.deepEqual(restored[0].barsPattern, d.barsPattern);
  assert.equal(
    clipboard.parseDrawingClipboardJson(JSON.stringify([{ ...d, barsPattern: { basePrice: 1, candles: [] } }])).length,
    0,
  );

  // Enter places the pattern after the latest visible replay bar, aligned to its close.
  const replayBars = bars.slice(0, 6);
  refs.displayBarsRef.current = replayBars;
  refs.pendingRef.current = {
    kind: "barsPattern",
    points: [{ time: 1000, price: 100 }, { time: 1200, price: 102 }],
  };
  assert.equal(handlers.finishBarsPatternAfterLatest(refs, ui), true);
  assert.equal(added[1].a.time, 1600);
  assert.equal(added[1].a.price, replayBars[5].close);

  // Source selection during replay cannot read beyond the displayed bars.
  const limited = ghost.captureBarsPattern(
    replayBars, { time: 1400, price: 0 }, { time: 1900, price: 0 },
  );
  assert.equal(limited.candles.length, 2);

  console.log("barsPatternSmoke: OK");
} finally {
  await server.close();
}
