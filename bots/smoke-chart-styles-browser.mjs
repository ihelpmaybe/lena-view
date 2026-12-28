import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { launchTestBrowser, startTestServer } from "./browser-test-helpers.mjs";

let browser;
let server;
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 0.05, `${message}: ${a} != ${b}`);

try {
  browser = await launchTestBrowser();
  server = await startTestServer("dev");
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    const traces = new WeakMap();
    window.__traceFor = (canvas) => traces.get(canvas) ?? { rects: [], texts: [], paths: [], borders: 0 };
    const get = (ctx) => {
      if (!traces.has(ctx.canvas)) traces.set(ctx.canvas, { rects: [], texts: [], paths: [], borders: 0 });
      return traces.get(ctx.canvas);
    };
    const proto = CanvasRenderingContext2D.prototype;
    const paths = new WeakMap();
    const wrap = (name, fn) => {
      const original = proto[name];
      proto[name] = function (...args) {
        fn.call(this, get(this), args);
        return original.apply(this, args);
      };
    };
    wrap("fillRect", function (t, [x, y, w, h]) {
      if (x === 0 && y === 0 && Math.abs(w - this.canvas.clientWidth) <= 1 &&
          Math.abs(h - this.canvas.clientHeight) <= 1) {
        t.rects = []; t.texts = []; t.paths = []; t.borders = 0;
      }
      t.rects.push({ x, y, w, h, color: this.fillStyle });
    });
    wrap("strokeRect", (t) => { t.borders++; });
    wrap("fillText", function (t, [text, x, y]) {
      t.texts.push({ text: String(text), x, y });
    });
    wrap("beginPath", function () { paths.set(this, []); });
    for (const name of ["moveTo", "lineTo", "ellipse"]) {
      wrap(name, function (_t, args) {
        if (!paths.has(this)) paths.set(this, []);
        paths.get(this).push({ name, args });
      });
    }
    wrap("stroke", function (t) {
      t.paths.push({
        color: this.strokeStyle, width: this.lineWidth,
        points: [...(paths.get(this) ?? [])],
      });
    });
  });
  await page.goto(server.url, { waitUntil: "domcontentloaded" });
  await page.locator(".chart-host canvas").first().waitFor();

  await page.evaluate(async () => {
    const m = await import("/src/chart/canvasChart.ts");
    const main = await import("/src/chart/rebuildSeriesMain.ts");
    const patch = await import("/src/chart/patchMainSeriesStyle.ts");
    const rebuild = await import("/src/chart/rebuildSeries.ts");
    const host = document.createElement("div");
    host.id = "style-test";
    host.style.cssText = "position:fixed;left:0;top:0;width:1000px;height:700px;z-index:2147483647;background:#000";
    document.body.appendChild(host);
    const chart = m.createChart(host, {
      crosshair: {
        horzLine: { labelBackgroundColor: "#123456" },
        vertLine: { labelBackgroundColor: "#654321" },
      },
      localization: {
        timeFormatter: (t) => `T${t}`,
        priceFormatter: (p) => `P${p.toFixed(2)}`,
      },
    });
    const closes = [100, 101, 100, 103, 102, 105, 104, 101, 99, 100, 98, 101, 104, 103, 106, 102];
    const bars = closes.map((close, i) => ({
      time: 1000 + i * 60,
      open: i ? closes[i - 1] : close,
      high: Math.max(close, i ? closes[i - 1] : close) + 1,
      low: Math.min(close, i ? closes[i - 1] : close) - 1,
      close,
      volume: 1000 + i * 100,
    }));
    window.__style = { m, main, patch, rebuild, host, chart, bars, series: null, previous: "candles" };
  });

  const renderStyle = async (style, invert = false) => page.evaluate(async ({ style, invert }) => {
    const s = window.__style;
    const { chart, bars } = s;
    if (s.series) {
      const patched = s.patch.patchMainSeriesStyle(chart, s.series, bars, s.previous, style);
      s.series = patched ?? s.rebuild.restyleMainSeries(
        chart, { bars, chartStyle: style, interval: "1m" }, s.series,
      );
    } else {
      s.series = s.main.createMainSeries(chart, bars, style);
    }
    s.previous = style;
    s.series.applyOptions({
      upColor: "#00ff01", downColor: "#ff0001",
      boxSize: 1,
      priceLineVisible: false, lastValueVisible: false,
    });
    chart.priceScale().applyOptions({ invertScale: invert });
    chart.timeScale().fitContent();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const canvas = s.host.querySelector("canvas");
    return {
      ...window.__traceFor(canvas),
      options: s.series.options(),
      paneHeight: chart.panes()[0].getHeight(),
      plotWidth: chart.timeScale().width(),
      bars: bars.map((b) => ({
        ...b,
        x: chart.timeScale().timeToCoordinate(b.time),
        closeY: s.series.priceToCoordinate(b.close),
        highY: s.series.priceToCoordinate(b.high),
        lowY: s.series.priceToCoordinate(b.low),
      })),
      roundTrips: bars.map((b) => {
        const x = chart.timeScale().timeToCoordinate(b.time);
        const logical = chart.timeScale().coordinateToLogical(x);
        return Math.abs(chart.timeScale().logicalToCoordinate(logical) - x);
      }),
    };
  }, { style, invert });

  const colored = (t) => t.rects.filter((r) => r.color === "#00ff01" || r.color === "#ff0001");

  for (const style of ["renko", "kagi", "pnf", "linebreak", "columns", "highLow"]) {
    const t = await renderStyle(style);
    assert.equal(t.options.displayStyle, style);
    assert.equal(t.borders, 0, `${style} does not render candle borders`);
    assert.ok(t.roundTrips.every((d) => d < 1e-6), `${style} coordinate round trips`);
    const rects = colored(t);
    const paths = t.paths.filter((p) => p.color === "#00ff01" || p.color === "#ff0001");

    if (style === "renko" || style === "linebreak") {
      assert.ok(rects.length >= 3, `${style} renders blocks`);
      assert.ok(rects.some((r) => r.color === "#00ff01"));
      assert.ok(rects.some((r) => r.color === "#ff0001"));
      for (let i = 1; i < rects.length; i++) {
        const a = rects[i - 1];
        const b = rects[i];
        assert.ok(b.x > a.x, `${style} blocks progress horizontally`);
        near(b.x - a.x, rects[1].x - rects[0].x, `${style} equal spacing`);
        if (style === "renko") near(b.h, a.h, "Renko fixed brick height");
      }
    } else if (style === "kagi") {
      const vertical = paths.filter((p) => p.points.length === 2 &&
        Math.abs(p.points[0].args[0] - p.points[1].args[0]) < 1e-6);
      const horizontal = paths.filter((p) => p.points.length === 2 &&
        Math.abs(p.points[0].args[1] - p.points[1].args[1]) < 1e-6);
      assert.ok(vertical.length >= 2, "Kagi vertical lines");
      assert.ok(horizontal.length >= 1, "Kagi horizontal connectors");
      assert.ok(vertical.some((p) => p.width === 3), "Kagi thick lines");
      assert.ok(vertical.some((p) => p.width === 1), "Kagi thin lines");
      assert.equal(rects.length, 0);
    } else if (style === "pnf") {
      assert.ok(paths.some((p) => p.color === "#00ff01" &&
        p.points.some((q) => q.name === "lineTo")), "P&F X marks");
      assert.ok(paths.some((p) => p.color === "#ff0001" &&
        p.points.some((q) => q.name === "ellipse")), "P&F O marks");
      assert.equal(rects.length, 0);
    } else if (style === "columns") {
      assert.equal(rects.length, t.bars.length);
      rects.forEach((r, i) => {
        near(r.x + r.w / 2, t.bars[i].x, "column x");
        near(r.y, t.bars[i].closeY, "column top at close");
        near(r.y + r.h, t.paneHeight, "column reaches pane bottom");
      });
    } else if (style === "highLow") {
      assert.equal(rects.length, t.bars.length);
      rects.forEach((r, i) => {
        near(r.x + r.w / 2, t.bars[i].x, "range x");
        near(r.y, t.bars[i].highY, "range high");
        near(r.y + r.h, t.bars[i].lowY, "range low");
      });
    }
    if (process.env.LENA_SCREENSHOTS) {
      await page.locator("#style-test").screenshot({
        path: path.join(os.tmpdir(), `lena-style-${style}.png`),
      });
    }
    console.log(`PASS ${style}`);
  }

  for (const style of ["columns", "highLow"]) {
    const t = await renderStyle(style, true);
    colored(t).forEach((r, i) => {
      if (style === "columns") {
        near(r.y, 0, "inverted column base");
        near(r.y + r.h, t.bars[i].closeY, "inverted column close");
      } else {
        near(r.y, t.bars[i].lowY, "inverted range low");
        near(r.y + r.h, t.bars[i].highY, "inverted range high");
      }
    });
  }
  const restored = await renderStyle("candles");
  assert.equal(restored.borders, restored.bars.length, "switching back restores candles");
  assert.equal(restored.options.displayStyle, undefined);
  const area = await renderStyle("area");
  assert.equal(area.options.displayStyle, undefined);
  console.log("PASS inverted scales and style restoration");

  const cross = await page.evaluate(async () => {
    const s = window.__style;
    const { chart, m, bars } = s;
    const volume = m && chart.addSeries(m.HistogramSeries, {
      priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false,
    }, 1);
    volume.setData(bars.map((b) => ({ time: b.time, value: b.volume })));
    const indicator = chart.addSeries(m.LineSeries, {
      priceFormat: { precision: 3 }, priceLineVisible: false, lastValueVisible: false,
    }, 2);
    indicator.setData(bars.map((b, i) => ({ time: b.time, value: 40 + i })));
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const canvas = s.host.querySelector("canvas");
    const read = () => {
      const t = window.__traceFor(canvas);
      return {
        prices: t.rects.filter((r) => r.color === "#123456").map((r) =>
          t.texts.find((x) => Math.abs(x.y - (r.y + r.h / 2)) < 0.01 && x.x >= r.x)?.text),
        times: t.rects.filter((r) => r.color === "#654321").map((r) =>
          t.texts.find((x) => Math.abs(x.y - (r.y + r.h / 2)) < 0.01 &&
            Math.abs(x.x - (r.x + r.w / 2)) < 0.01)?.text),
      };
    };
    chart.setCrosshairPosition(bars[4].close, bars[4].time, s.series);
    await frame();
    const main = read();
    chart.setCrosshairPosition(indicator.data()[8].value, bars[8].time, indicator);
    await frame();
    const lower = read();
    chart.timeScale().setVisibleLogicalRange({ from: 2, to: 12 });
    await frame();
    const zoomed = read();
    chart.clearCrosshairPosition();
    await frame();
    const cleared = read();
    chart.setCrosshairPosition(bars[4].close, bars[4].time, s.series);
    chart.applyOptions({ crosshair: { mode: m.CrosshairMode.Hidden } });
    await frame();
    const hidden = read();
    chart.remove();
    s.host.remove();
    return { main, lower, zoomed, cleared, hidden };
  });

  assert.equal(cross.main.prices.length, 3, JSON.stringify(cross));
  assert.deepEqual(cross.main.prices, ["P102.00", "1.4K", "44.000"]);
  assert.deepEqual(cross.main.times, ["T1240", "T1240", "T1240"]);
  assert.deepEqual([...cross.lower.prices].sort(), ["1.8K", "48.000", "P99.00"]);
  assert.deepEqual(cross.lower.times, ["T1480", "T1480", "T1480"]);
  assert.deepEqual(cross.zoomed, cross.lower);
  assert.deepEqual(cross.cleared, { prices: [], times: [] });
  assert.deepEqual(cross.hidden, { prices: [], times: [] });
  console.log("PASS synchronized labels across internal panes");

  // Switch styles through the application's own menu.
  for (const label of ["Renko", "Kagi", "Point & figure", "Line break", "Columns", "High-low", "Candles"]) {
    await page.getByRole("button", { name: "Chart type", exact: true }).click();
    const item = page.getByRole("menuitem", { name: label, exact: true });
    if (label === "Candles" && await item.count() === 0) {
      const candlesLabel = await page.evaluate(async () => {
        const { CHART_STYLES } = await import("/src/data/markets.ts");
        return CHART_STYLES.find((s) => s.id === "candles").label;
      });
      await page.getByRole("menuitem", { name: candlesLabel, exact: true }).click();
    } else {
      await item.click();
    }
    await page.waitForTimeout(200);
    const rendered = await page.evaluate(() => {
      const c = document.querySelector(".chart-host canvas");
      const t = window.__traceFor(c);
      return {
        borders: t.borders,
        filled: t.rects.filter((r) => r.color === "#089981" || r.color === "#f23645").length,
        paths: t.paths.filter((p) => p.color === "#089981" || p.color === "#f23645").length,
      };
    });
    if (label === "Candles") {
      assert.ok(rendered.borders > 0, "application restores candles");
    } else {
      assert.equal(rendered.borders, 0, `${label} application view has no candle borders`);
      assert.ok(rendered.filled + rendered.paths > 0, `${label} renders in application`);
    }
    if (process.env.LENA_SCREENSHOTS) {
      await page.screenshot({
        path: path.join(os.tmpdir(), `lena-app-${label.replace(/[^a-z]/gi, "")}.png`),
      });
    }
  }
  console.log("PASS application chart type menu");

  // Exercise the actual desk layout and its linked React charts.
  await page.getByRole("button", { name: "Chart layout", exact: true }).click();
  await page.getByRole("menuitem", { name: /4-pane grid/ }).click();
  await page.waitForFunction(() => document.querySelectorAll(".chart-host canvas").length === 4);
  await page.waitForTimeout(300);
  const canvases = page.locator(".chart-host canvas");
  const box = await canvases.nth(1).boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.3);
  await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.32);
  await page.waitForTimeout(300);

  const linked = await page.evaluate(() => [...document.querySelectorAll(".chart-host canvas")].map((c) => {
    const t = window.__traceFor(c);
    return t.rects.filter((r) => r.color === "#7c4dff" && Math.abs(r.h - 28) < 0.01)
      .map((r) => t.texts.find((x) => Math.abs(x.y - (r.y + r.h / 2)) < 0.01 &&
        Math.abs(x.x - (r.x + r.w / 2)) < 0.01)?.text);
  }));
  for (const labels of linked.slice(1)) {
    assert.equal(labels.length, 1, `each linked chart shows a time label: ${JSON.stringify(linked)}`);
    assert.equal(labels[0], linked[1][0], "linked charts show the same time");
  }
  // The primary fixture predates the other symbols, so it has no corresponding bar.
  assert.deepEqual(linked[0], []);

  await page.mouse.move(2, 2);
  await page.waitForTimeout(300);
  const afterLeave = await page.evaluate(() => [...document.querySelectorAll(".chart-host canvas")].map((c) =>
    window.__traceFor(c).rects.filter((r) => r.color === "#7c4dff" && Math.abs(r.h - 28) < 0.01).length));
  assert.deepEqual(afterLeave, [0, 0, 0, 0], "linked labels clear when pointer leaves");
  console.log("PASS linked four-chart layout");

  assert.deepEqual(errors, []);
  console.log("smoke-chart-styles-browser: OK");
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
}
