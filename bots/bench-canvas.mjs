import assert from "node:assert/strict";
import { launchTestBrowser, startTestServer } from "./browser-test-helpers.mjs";

const server = await startTestServer();
let browser;
try {
  browser = await launchTestBrowser();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(server.url);
  await page.waitForSelector(".chart-host canvas");

  const results = [];
  for (const count of [10_000, 50_000, 100_000]) {
    const result = await page.evaluate(async (n) => {
      const m = await import("/src/chart/canvasChart.ts");
      document.getElementById("root").style.display = "none";
      const host = document.createElement("div");
      host.style.cssText = "position:fixed;left:0;top:0;width:1200px;height:700px;z-index:2147483647";
      document.body.appendChild(host);
      const chart = m.createChart(host);
      const candles = chart.addSeries(m.CandlestickSeries);
      const volume = chart.addSeries(m.HistogramSeries, {}, 1);
      const data = Array.from({ length: n }, (_, i) => {
        const open = 100 + Math.sin(i / 50) * 10;
        const close = open + Math.cos(i / 7);
        return { time: 1_700_000_000 + i * 60, open, high: Math.max(open, close) + 1, low: Math.min(open, close) - 1, close };
      });
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const start = performance.now();
      candles.setData(data);
      volume.setData(data.map((d, i) => ({ time: d.time, value: 1000 + (i % 100) })));
      chart.timeScale().fitContent();
      candles.priceToCoordinate(100);
      await frame();
      await frame();
      const loadMs = performance.now() - start;

      const canvas = host.querySelector("canvas");
      let draws = 0;
      const ctx = canvas.getContext("2d");
      const original = ctx.fillRect.bind(ctx);
      ctx.fillRect = (...args) => {
        if (args[0] === 0 && args[1] === 0 && args[2] === 1200 && args[3] === 700) draws++;
        return original(...args);
      };

      const measure = async (mode) => {
        if (mode === "full") chart.timeScale().fitContent();
        else chart.timeScale().setVisibleLogicalRange({ from: n - 500, to: n });
        await frame();
        await frame();
        const initial = chart.timeScale().getVisibleLogicalRange();
        const span = initial.to - initial.from;
        const intervals = [];
        draws = 0;
        const begin = await frame();
        let previous = begin;
        const frames = 30;
        for (let i = 0; i < frames; i++) {
          const shift = Math.sin(i / 5) * span * 0.05 - (mode === "recent" ? span * 0.1 : 0);
          chart.timeScale().setVisibleLogicalRange({
            from: initial.from + shift,
            to: initial.to + shift,
          });
          const now = await frame();
          intervals.push(now - previous);
          previous = now;
        }
        const elapsed = previous - begin;
        intervals.sort((a, b) => a - b);
        const coordStart = performance.now();
        for (let i = 0; i < 1000; i++) chart.timeScale().logicalToCoordinate(n - 100);
        return {
          fps: Number((frames * 1000 / elapsed).toFixed(1)),
          medianFrameMs: Number(intervals[Math.floor(intervals.length / 2)].toFixed(1)),
          p95FrameMs: Number(intervals[Math.floor(intervals.length * 0.95)].toFixed(1)),
          draws,
          coordinate1000Ms: Number((performance.now() - coordStart).toFixed(2)),
        };
      };
      const full = await measure("full");
      const recent = await measure("recent");
      chart.remove();
      host.remove();
      return { bars: n, loadMs: Number(loadMs.toFixed(1)), full, recent };
    }, count);
    results.push(result);
    console.log(JSON.stringify(result));
  }
  assert.deepEqual(errors, []);
  console.log(`Browser: ${browser.browserType().name()} ${browser.version()}`);
} finally {
  if (browser) await browser.close();
  await server.close();
}
