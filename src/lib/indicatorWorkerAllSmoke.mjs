#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const mode = process.argv[2] ?? "worker";
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL("../..", import.meta.url)),
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true, include: [] },
});

let bridge;
try {
  const workerScope = { onmessage: null, postMessage: null };
  globalThis.self = workerScope;

  const load = (p) => server.ssrLoadModule(p);
  await load("/src/lib/indicatorCalc.worker.ts");
  bridge = await load("/src/lib/indicatorCalcBridge.ts");
  const { precomputeWorkerIndicators } = await load("/src/lib/indicatorPrecompute.ts");
  const { buildIndicatorSeries } = await load("/src/chart/rebuildSeriesIndicators.ts");
  const { resolveChartIndicator } = await load("/src/lib/indicatorCalculations.ts");
  const { sanitizeSeriesPoints } = await load("/src/chart/rebuildSeriesSanitize.ts");
  const all = {
    ...(await load("/src/lib/indicators.ts")),
    ...(await load("/src/lib/indicatorsRegressionAroon.ts")),
  };

  const bars = Array.from({ length: 160 }, (_, i) => {
    const close = 100 + Math.sin(i / 5) * 8 + i * 0.1;
    return {
      time: 1_700_000_000 + i * 3600,
      open: close - 0.5,
      high: close + 2,
      low: close - 2,
      close,
      volume: 100 + (i % 17) * 10,
    };
  });

  const cases = [
    ["VWAP", "vwap"],
    ["Anchored VWAP", "anchoredVwap"],
    ["Linear Regression Channel", "linearRegressionChannel"],
    ["Bollinger Bands", "bollinger"],
    ["Donchian Channels", "donchian"],
    ["Keltner Channels", "keltner"],
    ["Ichimoku Cloud", "ichimoku"],
    ["Parabolic SAR", "parabolicSar"],
    ["Pivot Points", "pivotPointsClassic"],
    ["Supertrend", "supertrend"],
    ["SMA", "sma"],
    ["EMA", "ema"],
    ["50", "ema"],
    ["Aroon", "aroon"],
    ["Momentum", "momentum"],
    ["Chaikin Money Flow", "chaikinMoneyFlow"],
    ["Ultimate Oscillator", "ultimateOscillator"],
    ["Stochastic RSI", "stochasticRsi"],
    ["Stochastic", "stochastic"],
    ["ATR", "atr"],
    ["ADX", "adx"],
    ["CCI", "cci"],
    ["OBV", "obv"],
    ["Money Flow Index", "mfi"],
    ["Awesome Oscillator", "awesomeOscillator"],
    ["Williams %R", "williamsR"],
    ["Fisher Transform", "fisherTransform"],
  ];
  const make = (name, id, extra = {}) => ({
    id,
    name,
    pane: "overlay",
    visible: true,
    ...extra,
  });
  const defaults = cases.map(([name], i) => make(name, `d${i}`));
  const custom = cases.map(([name], i) =>
    make(name, `c${i}`, { period: 12.7, period2: 18.3, signalPeriod: 30, stdDev: 0.3 }),
  );
  const invalid = cases.map(([name], i) =>
    make(name, `i${i}`, { period: -1, period2: 0, signalPeriod: NaN, stdDev: -2 }),
  );
  const legacy = [make("RSI", "rsi"), make("MACD", "macd")];
  const indicators = [...defaults, ...custom, ...invalid, ...legacy];

  function render(input, list, pre) {
    const series = [];
    const chart = {
      addSeries(type, options) {
        const s = {
          type,
          options,
          data: [],
          setData(data) {
            this.data = data;
          },
        };
        series.push(s);
        return s;
      },
      priceScale() {
        return { applyOptions() {} };
      },
    };
    buildIndicatorSeries(chart, input, list, [], pre);
    return series.map(({ type, options, data }) => ({ type, options, data }));
  }

  const requests = [];
  let behavior = mode;
  let terminated = 0;

  class TestWorker {
    constructor() {
      if (behavior === "constructor") throw new Error("worker construction failed");
    }
    postMessage(req) {
      if (behavior === "post") throw new Error("post failed");
      requests.push(structuredClone(req));
      setTimeout(() => {
        if (behavior === "crash") {
          this.onerror?.();
          return;
        }
        if (behavior === "messageerror") {
          this.onmessageerror?.();
          return;
        }
        if (behavior === "error") {
          this.onmessage({ data: { id: req.id, ok: false, error: "calculation failed" } });
          return;
        }
        workerScope.postMessage = (out) => {
          const data = structuredClone(out);
          if (behavior === "sentinel" && data.ok && data.kind === "batch") {
            const mark = (points) => points.map((p) => ({ ...p, value: 123456 }));
            for (const entry of data.data) {
              if (!entry) continue;
              if (Array.isArray(entry.data)) entry.data = mark(entry.data);
              else {
                for (const key of Object.keys(entry.data)) {
                  entry.data[key] = mark(entry.data[key]);
                }
              }
            }
          }
          if (behavior === "partial" && data.ok && data.kind === "batch") {
            data.data[0] = null;
          }
          this.onmessage({ data });
        };
        workerScope.onmessage({ data: structuredClone(req) });
      }, 0);
    }
    terminate() {
      terminated++;
    }
  }

  if (mode === "unavailable") delete globalThis.Worker;
  else globalThis.Worker = TestWorker;

  const expected = render(bars, indicators);
  assert.ok(expected.length > 100);
  for (const s of expected) assert.ok(s.data.length > 0, JSON.stringify(s.options));

  const pre = await precomputeWorkerIndicators(bars, indicators);
  assert.deepEqual(render(bars, indicators, pre), expected);

  if (mode === "worker") {
    assert.equal(pre.byId.size, indicators.length);
    const batches = requests.filter((r) => r.kind === "batch");
    assert.equal(batches.length, 1, "all additional indicators share one batch");
    assert.equal(batches[0].jobs.length, cases.length * 3);
    assert.deepEqual(
      requests.filter((r) => r.kind !== "batch").map((r) => r.kind),
      ["rsi", "macd"],
    );

    for (const group of [defaults, custom, invalid]) {
      group.forEach((ind, i) => {
        const entry = pre.byId.get(ind.id);
        assert.equal(entry.kind, cases[i][1], ind.name);
        assert.deepEqual(entry.data, all[entry.kind](bars, ...entry.args), ind.name);
      });
    }

    // Check defaults and custom displacement independently of the resolver.
    assert.deepEqual(pre.byId.get("d6").data, all.ichimoku(bars, 9, 26, 52, 26));
    assert.deepEqual(pre.byId.get("c6").data, all.ichimoku(bars, 12, 18, 30, 18));
    assert.deepEqual(pre.byId.get("c1").data, all.anchoredVwap(bars, 11.7));
    assert.deepEqual(pre.byId.get("d12").data, all.ema(bars, 50));

    // Distinct worker values prove that every rendered indicator consumes worker output.
    behavior = "sentinel";
    const marked = await precomputeWorkerIndicators(bars, defaults);
    for (const ind of defaults) {
      const rendered = render(bars, [ind], marked);
      assert.ok(rendered.length > 0, ind.name);
      for (const s of rendered) {
        assert.ok(s.data.length > 0, ind.name);
        assert.ok(s.data.every((p) => p.value === 123456), `${ind.name} uses worker data`);
      }
    }

    behavior = "worker";
    requests.length = 0;
    const skipped = [
      make("SMA", "hidden", { visible: false }),
      make("Volume", "volume"),
      make("Unknown indicator", "unknown"),
      make("Volume Profile Visible Range", "profile"),
    ];
    assert.equal((await precomputeWorkerIndicators(bars, skipped)).byId.size, 0);
    assert.equal(requests.length, 0);

    const overlap = [
      make("Bollinger MACD", "overlap1"),
      make("Chaikin MACD", "overlap2"),
      make("ATR 14", "overlap3"),
    ];
    assert.deepEqual(
      overlap.map((ind) => resolveChartIndicator(ind)?.kind),
      ["bollinger", "chaikinMoneyFlow", "ema"],
    );
    assert.deepEqual(
      render(bars, overlap, await precomputeWorkerIndicators(bars, overlap)),
      render(bars, overlap),
    );

    const empty = await precomputeWorkerIndicators([], defaults);
    assert.deepEqual(render([], defaults, empty), render([], defaults));

    // Changed parameters must not reuse an earlier worker result.
    const changed = defaults.map((ind) => ({ ...ind, period: 8 }));
    assert.deepEqual(render(bars, changed, pre), render(bars, changed));
    const renamed = [make("EMA", defaults[3].id)];
    assert.deepEqual(render(bars, renamed, pre), render(bars, renamed));

    behavior = "partial";
    const partial = await precomputeWorkerIndicators(bars, defaults);
    assert.equal(partial.byId.has(defaults[0].id), false);
    assert.equal(partial.byId.size, defaults.length - 1);
    assert.deepEqual(render(bars, defaults, partial), render(bars, defaults));

    behavior = "error";
    const failed = await precomputeWorkerIndicators(bars, indicators);
    assert.deepEqual(render(bars, indicators, failed), expected);

    behavior = "post";
    const postFailed = await precomputeWorkerIndicators(bars, indicators);
    assert.deepEqual(render(bars, indicators, postFailed), expected);

    behavior = "worker";
    // Existing individual worker requests remain supported.
    assert.deepEqual(await bridge.computeBollingerAsync(bars, 20, 2), all.bollinger(bars, 20, 2));
    assert.deepEqual(await bridge.computeIchimokuAsync(bars), all.ichimoku(bars));

    let response;
    workerScope.postMessage = (out) => {
      response = out;
    };
    workerScope.onmessage({
      data: {
        id: 999,
        kind: "batch",
        bars,
        jobs: [
          { kind: "unsupported", args: [] },
          { kind: "sma", args: [3] },
        ],
      },
    });
    assert.equal(response.ok, true);
    assert.equal(response.data[0], null);
    assert.deepEqual(response.data[1].data, all.sma(bars, 3));
    assert.deepEqual(
      render(bars, [defaults[10]])[0].data,
      sanitizeSeriesPoints(all.sma(bars, 21)),
    );
  } else {
    for (const ind of [...defaults, ...custom, ...invalid]) {
      assert.equal(pre.byId.has(ind.id), false, `${mode}: ${ind.name} deferred to renderer`);
    }
    if (mode === "unavailable" || mode === "constructor") {
      assert.equal(bridge.indicatorWorkerUsesMainThreadOnly(), true);
      assert.equal(requests.length, 0);
    }
    if (mode === "crash" || mode === "messageerror") {
      assert.equal(bridge.indicatorWorkerUsesMainThreadOnly(), true);
      assert.equal(terminated, 1);
      const before = requests.length;
      const again = await precomputeWorkerIndicators(bars, indicators);
      assert.equal(requests.length, before);
      assert.deepEqual(render(bars, indicators, again), expected);
    }
  }

  console.log(`indicatorWorkerAllSmoke: ${mode} OK (${cases.length} additional indicator types)`);

  if (mode === "worker") {
    for (const childMode of ["unavailable", "constructor", "crash", "messageerror"]) {
      const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), childMode], {
        encoding: "utf8",
        timeout: 60_000,
      });
      if (child.stdout) process.stdout.write(child.stdout);
      if (child.stderr) process.stderr.write(child.stderr);
      assert.equal(child.status, 0, `${childMode} test failed`);
    }
  }
} finally {
  bridge?.terminateIndicatorWorker();
  await server.close();
}
