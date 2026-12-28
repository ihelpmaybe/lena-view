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
  const engine = await load("/src/chart/lenaChartDrawEngine.ts");
  const handlers = await load("/src/chart/lenaChartDrawingHandlers.ts");
  const { DrawingLayer } = await load("/src/chart/DrawingLayer.tsx");
  const { LENA_TOOLS_CATALOG } = await load("/src/data/toolsCatalog.ts");
  const lib = await load("/src/lib/drawings.ts");
  const fg = await load("/src/lib/forecastGeometry.ts");
  const shapes = await load("/src/lib/dedicatedShapes.ts");
  const clipboard = await load("/src/lib/drawingClipboard.ts");

  const bars = Array.from({ length: 30 }, (_, i) => ({
    time: 1000 + i * 100,
    open: 100,
    high: 104,
    low: 96,
    close: 101,
    volume: 1,
  }));
  let range = { from: 0, to: 32 };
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
      clientWidth: 500,
      clientHeight: 300,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 300 }),
    }),
    panes: () => [{ getHeight: () => 300 }],
  };
  const series = {
    priceToCoordinate: (p) => 300 - p,
    coordinateToPrice: (y) => 300 - y,
  };
  const pt = (i, price) => ({ time: 1000 + i * 100, price });

  function place(tool, points) {
    let pending = null;
    let draft = null;
    let preview = null;
    const added = [];
    const props = {
      tool,
      bars,
      drawings: [],
      magnet: "off",
      stayInDrawing: true,
      onAddDrawing: (d) => added.push(d),
    };
    const ui = {
      setPending: (v) => { pending = v; },
      setDraftScreen: (v) => { draft = v; },
      setHint() {},
    };
    const refs = {
      propsRef: { current: props },
      pendingRef: { current: null },
      displayBarsRef: { current: bars },
    };
    points.forEach((p, index) => {
      refs.pendingRef.current = pending;
      const x = ((p.time - 1000) / 100) * 10;
      const y = 300 - p.price;
      const prep = engine.prepareChartClick(
        chart, series, refs, tool,
        { point: { x, y }, seriesData: new Map() },
        null, ui,
      );
      assert.ok(prep, `${tool}: click accepted`);
      if (pending) {
        draft = handlers.buildDraftScreenPreview(
          chart, series, props, bars, pending, { x, y }, p.time,
          index >= 0 && p.time > bars[bars.length - 1].time ? p : undefined,
        );
      }
      // Keep the preview from before the final click, which clears the active draft.
      if (pending) preview = draft;
      const wrapped = engine.withFutureViewport(chart, bars, props, ui, series);
      engine.finishChartClick(
        wrapped.props, bars, pending, tool, prep.kind, prep.kind, prep.pt, wrapped.ui,
        {
          oneClick: lib.isOneClickDrawKind(prep.kind),
          poly: lib.isPolylineDrawKind(prep.kind),
          threeClick: lib.isThreeClickDrawKind(prep.kind),
        },
      );
      if (index < points.length - 1) assert.equal(added.length, 0, `${tool}: not finished early`);
    });
    assert.equal(added.length, 1, `${tool}: creates one drawing`);
    return { drawing: added[0], draft: preview };
  }

  const render = (drawings, draft = null) =>
    renderToStaticMarkup(React.createElement(DrawingLayer, {
      chart, series, bars, drawings, draft, selectedId: null,
      placing: false, version: 0, onSelect() {}, onContextMenu() {},
    }));
  const pick = (d, x, y) =>
    lib.pickDrawingAt([d], x, y, (drawing) =>
      handlers.projectDrawingToScreen(chart, series, bars, drawing));

  const created = [];

  // 45 Forecast
  {
    const { drawing: d, draft } = place("forecast", [pt(2, 100), pt(8, 120)]);
    created.push(d);
    assert.equal(d.kind, "forecast");
    const html = render([d]);
    assert.match(html, /data-drawing-kind="forecast"/);
    assert.match(html, /\+20\.00%/);
    assert.match(html, /target missed/);
    assert.match(render([], draft), /data-drawing-kind="forecast"/);
    assert.equal(fg.forecastStats(pt(2, 100), pt(8, 103), bars).status, "reached");
    assert.equal(fg.forecastStats(pt(25, 100), pt(35, 90), bars).status, "pending");
    assert.equal(pick(d, 70, 181), d.id);
    assert.equal(pick(d, 250, 20), null);
    assert.match(render([{ ...d, kind: "long", text: "Forecast" }]), /data-drawing-kind="forecast"/);
  }

  // 46 Projection
  {
    const { drawing: d, draft } = place("projection", [pt(2, 100), pt(6, 120), pt(10, 110)]);
    created.push(d);
    assert.equal(d.kind, "projection");
    assert.equal(d.points.length, 3);
    const projected = fg.projectionChartPoints(d.points, bars);
    assert.deepEqual(projected.find((p) => p.ratio === 1).point, pt(14, 130));
    assert.match(render([d]), /data-drawing-kind="projection"/);
    assert.match(render([], draft), /1\.618/);
    assert.equal(pick(d, 120, 180), d.id);
    assert.equal(pick(d, 280, 20), null);
  }

  // 47 Ghost Feed
  {
    const { drawing: d } = place("ghostFeed", [pt(28, 100), pt(34, 120)]);
    created.push(d);
    assert.equal(d.kind, "ghostFeed");
    const candles = fg.generateGhostFeed(d.a, d.b, bars);
    assert.equal(candles.length, 6);
    assert.equal(candles[0].open, 100);
    assert.equal(candles.at(-1).close, 120);
    assert.deepEqual(candles, fg.generateGhostFeed(d.a, d.b, bars));
    for (const c of candles) {
      assert.ok(c.high >= Math.max(c.open, c.close));
      assert.ok(c.low <= Math.min(c.open, c.close));
    }
    const html = render([d]);
    assert.equal((html.match(/data-ghost-candle=/g) ?? []).length, 6);
    assert.match(html, /Ghost Feed \(synthetic\)/);
    assert.equal(pick(d, 280, 300 - candles[0].open), d.id);
  }

  // 54 Circle
  {
    const { drawing: d } = place("circle", [pt(10, 100), pt(13, 140)]);
    created.push(d);
    assert.equal(d.kind, "circle");
    const html = render([d]);
    assert.match(html, /<circle cx="100" cy="200" r="50"/);
    assert.equal(pick(d, 100, 155), d.id);
    assert.equal(pick(d, 150, 150), null);
  }

  // 55 Left and right arrows
  {
    const left = place("arrowMarkLeft", [pt(10, 100)]).drawing;
    const right = place("arrowMarkRight", [pt(10, 100)]).drawing;
    created.push(left, right);
    assert.equal(left.kind, "arrow");
    assert.equal(left.text, "left");
    assert.equal(right.text, "right");
    assert.match(render([left]), /data-drawing-kind="arrow-left"/);
    assert.match(render([right]), /data-drawing-kind="arrow-right"/);
    assert.ok(shapes.horizontalArrowPoints({ x: 0, y: 0 }, "left").some((p) => p.x === 24));
    assert.ok(shapes.horizontalArrowPoints({ x: 0, y: 0 }, "right").some((p) => p.x === -24));
    assert.equal(pick(left, 120, 200), left.id);
    assert.equal(pick(right, 80, 200), right.id);
    assert.equal(pick(left, 60, 200), null);
    assert.equal(lib.drawingLabel(left.kind, left.text), "Arrow Mark Left");
  }

  // 56 Triangle Pattern
  {
    const { drawing: d, draft } = place("trianglePattern", [
      pt(2, 160), pt(4, 80), pt(10, 140), pt(12, 100),
    ]);
    created.push(d);
    assert.equal(d.kind, "trianglePattern");
    assert.equal(d.points.length, 4);
    const html = render([d]);
    assert.match(html, /data-drawing-kind="trianglePattern"/);
    assert.match(html, /Symmetrical Triangle/);
    assert.match(render([], draft), /data-drawing-kind="trianglePattern"/);
    assert.equal(pick(d, 70, 180), d.id);
    assert.equal(pick(d, 280, 20), null);
  }

  // 57 Fixed Gann Square
  {
    const { drawing: d } = place("gannSquareFixed", [pt(10, 100), pt(14, 160)]);
    created.push(d);
    assert.equal(d.kind, "gannSquareFixed");
    assert.deepEqual(d.b, pt(16, 160));
    const html = render([d]);
    assert.match(html, /data-drawing-kind="gannSquareFixed"/);
    assert.match(html, /Gann Square Fixed/);
    assert.equal(pick(d, 120, 170), d.id);
    assert.equal(pick(d, 250, 20), null);

    // Changing the price scale keeps the square attached to its price/time corners.
    const original = series.priceToCoordinate;
    series.priceToCoordinate = (p) => 300 - (p - 100) * 2 - 100;
    const scaled = render([d]);
    series.priceToCoordinate = original;
    assert.match(scaled, /width="60" height="120"/);
  }

  const restored = clipboard.parseDrawingClipboardJson(clipboard.drawingsToClipboardJson(created));
  assert.deepEqual(restored.map((d) => d.kind), created.map((d) => d.kind));

  for (const name of [
    "Forecast", "Projection", "Ghost Feed", "Circle", "Arrow Mark Left",
    "Arrow Mark Right", "Triangle Pattern", "Gann Square Fixed", "Bars Pattern",
  ]) {
    assert.equal(LENA_TOOLS_CATALOG.find((e) => e.name === name)?.status, "wire", name);
  }

  console.log("dedicatedDrawingToolsSmoke: OK");
} finally {
  await server.close();
}
