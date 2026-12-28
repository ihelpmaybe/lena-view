#!/usr/bin/env node
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const { stepPolylinePlacement } = await server.ssrLoadModule("/src/chart/lenaChartPlacement.ts");
  const { cleanPolylinePoints } = await server.ssrLoadModule("/src/lib/polylineFinish.ts");
  const p = (time, price) => ({ time, price });
  const project = (pt) => ({ x: pt.time, y: pt.price });

  function setup(tool, stayInDrawing = false) {
    const state = { pending: null, hint: "", drawings: [], tool };
    const props = {
      tool,
      stayInDrawing,
      onAddDrawing: (d) => state.drawings.push(d),
      onToolChange: (t) => { state.tool = t; },
    };
    const ui = {
      setPending: (v) => { state.pending = v; },
      setDraftScreen() {},
      setHint: (v) => { state.hint = v; },
    };
    const click = (pt) => stepPolylinePlacement(props, tool, state.pending, pt, ui, project);
    return { state, click };
  }

  for (const tool of ["path", "polyline"]) {
    const { state, click } = setup(tool);
    click(p(0, 0));
    click(p(2, 2));
    assert.equal(state.pending.points.length, 1, "duplicate first point is ignored");
    click(p(50, 20));
    click(p(100, 0));
    assert.equal(state.drawings.length, 0);
    assert.equal(state.pending.points.length, 3);
    assert.match(state.hint, /Enter/);
    click(p(103, 2));
    assert.equal(state.drawings.length, 1);
    assert.equal(state.drawings[0].kind, tool);
    assert.deepEqual(state.drawings[0].points, [p(0, 0), p(50, 20), p(100, 0)]);
    assert.equal(state.pending, null);
    assert.equal(state.tool, "cursor");
  }

  {
    const { state, click } = setup("polyline", true);
    click(p(0, 0));
    click(p(100, 0));
    click(p(100, 100));
    assert.match(state.hint, /first point to close/);
    click(p(3, 3));
    assert.deepEqual(state.drawings[0].points, [p(0, 0), p(100, 0), p(100, 100), p(0, 0)]);
    assert.equal(state.tool, "polyline");
  }

  {
    const { state, click } = setup("path");
    click(p(0, 0));
    click(p(100, 0));
    click(p(100, 100));
    click(p(0, 0));
    assert.equal(state.drawings.length, 0, "path does not automatically close");
    assert.equal(state.pending.points.length, 4);
  }

  assert.deepEqual(
    cleanPolylinePoints([p(0, 0), p(0, 0), p(NaN, 1), p(10, 10)]),
    [p(0, 0), p(10, 10)],
  );
  console.log("polylineFinishSmoke: OK");
} finally {
  await server.close();
}
