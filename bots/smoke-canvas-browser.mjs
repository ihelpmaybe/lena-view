import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "vite";
import { launchTestBrowser, root, startTestServer } from "./browser-test-helpers.mjs";
import { testTweetDrop } from "./tweet-drop-test.mjs";

const fixture = JSON.parse(fs.readFileSync(path.join(root, "fixtures/ohlc/BTCUSD-1H.json"), "utf8")).bars;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "lena-browser-"));
let browser;
let dev;
let prod;
let failures = 0;

async function instrument(page) {
  await page.addInitScript(() => {
    const state = { rects: [], strokes: [], lines: [], text: [], arcs: 0, dashes: 0 };
    window.__canvasTrace = state;
    const proto = CanvasRenderingContext2D.prototype;
    const wrap = (name, fn) => {
      const original = proto[name];
      proto[name] = function (...args) {
        if (this.canvas?.getAttribute("aria-label") === "Price chart") fn.call(this, args);
        return original.apply(this, args);
      };
    };
    wrap("fillRect", function (args) {
      const [x, y, w, h] = args;
      if (x === 0 && y === 0 && Math.abs(w - this.canvas.clientWidth) <= 1 &&
          Math.abs(h - this.canvas.clientHeight) <= 1) {
        state.rects = [];
        state.strokes = [];
        state.lines = [];
        state.text = [];
        state.arcs = 0;
        state.dashes = 0;
      }
      state.rects.push({ x, y, w, h, color: typeof this.fillStyle === "string" ? this.fillStyle : "" });
    });
    wrap("strokeRect", (args) => {
      const [x, y, w, h] = args;
      state.strokes.push({ x, y, w, h });
    });
    // Indicator stroke colors are assigned after the path is traced.
    wrap("stroke", function () {
      state.lines.push({ color: this.strokeStyle });
    });
    wrap("fillText", (args) => state.text.push({ text: String(args[0]), x: args[1], y: args[2] }));
    wrap("arc", () => { state.arcs++; });
    wrap("setLineDash", (args) => {
      if (args[0]?.length) state.dashes++;
    });
  });
}

async function settle(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(100);
}

async function openApp(server, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
    ...options,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await instrument(page);
  await page.goto(server.url, { waitUntil: "domcontentloaded" });
  try {
    await page.waitForFunction(() => window.__canvasTrace?.strokes.length >= 10, null, { timeout: 15000 });
    await settle(page);
  } catch (error) {
    await context.close();
    throw error;
  }
  return { context, page, errors };
}

async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures++;
    console.error(`FAIL ${name}:`, error);
  }
}

async function withApp(server, options, fn) {
  const app = await openApp(server, options);
  try {
    await fn(app.page);
    assert.deepEqual(app.errors, [], "uncaught browser errors");
  } finally {
    await app.context.close();
  }
}

const trace = (page) => page.evaluate(() => window.__canvasTrace);
const candleXs = (t) => t.strokes.map((r) => r.x + r.w / 2);
const spacing = (xs) => (xs.at(-1) - xs[0]) / Math.max(1, xs.length - 1);

async function addIndicator(page, name) {
  await page.getByRole("button", { name: /Indicators/i }).first().click();
  const dialog = page.locator(".ind-modal");
  await dialog.getByRole("tab", { name: "Add", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Search indicators" }).fill(name);
  await dialog.locator("button.menu-item").filter({
    has: page.locator("span", { hasText: new RegExp(`^${name}$`) }),
  }).first().click();
  await settle(page);
}

async function checkDefault(page) {
  const legend = await page.locator(".legend").first().textContent();
  assert.match(legend, /BTCUSD\s*·\s*1H/);
  assert.ok(legend.includes(fixture.at(-1).close.toLocaleString("en-US")), `default close missing: ${legend}`);
  assert.equal(await page.locator(".chart-feed-error").count(), 0);
  const t = await trace(page);
  assert.ok(t.strokes.length >= 10, "candles rendered");
}

async function isolated(page) {
  await page.evaluate(async () => {
    const m = await import("/src/chart/canvasChart.ts");
    const host = document.createElement("div");
    host.id = "isolated-chart-test";
    host.style.cssText = "position:fixed;inset:0 auto auto 0;width:900px;height:600px;z-index:2147483647;background:#000";
    document.body.appendChild(host);
    const chart = m.createChart(host, { crosshair: { mode: m.CrosshairMode.Normal } });
    const candles = chart.addSeries(m.CandlestickSeries);
    const data = Array.from({ length: 200 }, (_, i) => {
      const close = 100 * Math.exp(i / 100);
      return { time: 1700000000 + i * 3600, open: close * 0.99, high: close * 1.02, low: close * 0.98, close };
    });
    candles.setData(data);
    chart.timeScale().setVisibleLogicalRange({ from: 50, to: 150 });
    window.__isolated = { m, host, chart, candles, data, moves: 0 };
    chart.subscribeCrosshairMove(() => { window.__isolated.moves++; });
  });
  await settle(page);
}

try {
  browser = await launchTestBrowser();
  dev = await startTestServer("dev");

  await test("default BTCUSD 1H in development", () => withApp(dev, {}, checkDefault));

  await test("default BTCUSD 1H in production", async () => {
    const outDir = path.join(temp, "dist");
    await build({
      root,
      configFile: path.join(root, "vite.config.ts"),
      logLevel: "error",
      build: { outDir, emptyOutDir: true },
    });
    prod = await startTestServer("production", outDir);
    await withApp(prod, {}, checkDefault);
  });

  await test("canvas candles, volume, indicators, zoom, pan, and crosshair", () =>
    withApp(dev, {}, async (page) => {
      let t = await trace(page);
      const canvas = page.locator(".chart-host canvas").first();
      const box = await canvas.boundingBox();
      assert.ok(box && box.width > 300 && box.height > 200);
      const candles = t.strokes.length;
      const volume = t.rects.filter((r) =>
        r.w > 0 && r.w <= 24 && r.y > box.height * 0.55 && r.y + r.h <= box.height);
      assert.ok(candles >= 10, "candles");
      assert.ok(volume.length >= 10, "volume bars");
      assert.ok(t.lines.some((l) => l.color === "#f0b90b"), "EMA line");

      await addIndicator(page, "RSI");
      await page.getByRole("button", { name: "Hide RSI" }).waitFor();
      await settle(page);
      t = await trace(page);
      assert.ok(t.lines.some((l) => l.color === "#e040fb"), "RSI line");
      await page.getByRole("button", { name: "Hide RSI" }).click();
      await settle(page);
      assert.ok(!(await trace(page)).lines.some((l) => l.color === "#e040fb"), "hidden RSI");

      await page.mouse.move(5, 5);
      await settle(page);
      const idleDashes = (await trace(page)).dashes;
      const before = candleXs(await trace(page));
      const cx = box.x + box.width * 0.45;
      const cy = box.y + box.height * 0.35;
      await page.mouse.move(cx, cy);
      await page.mouse.wheel(0, -300);
      await settle(page);
      const zoomed = candleXs(await trace(page));
      assert.ok(spacing(zoomed) > spacing(before), "wheel zooms in");

      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 100, cy, { steps: 8 });
      await page.mouse.up();
      await settle(page);
      const panned = candleXs(await trace(page));
      assert.notDeepEqual(panned, zoomed, "drag pans chart");
      assert.ok(Math.abs(spacing(panned) - spacing(zoomed)) < 0.5, "pan preserves zoom");

      await page.mouse.move(cx + 20, cy + 10);
      await settle(page);
      assert.ok((await trace(page)).dashes > idleDashes, "crosshair rendered");
      await page.mouse.move(5, 5);
      await settle(page);
      assert.equal((await trace(page)).dashes, idleDashes, "crosshair clears");
    }));

  await test("paste tweet and pin it to the nearest bar", () =>
    withApp(dev, {}, async (page) => {
      const target = fixture[Math.floor(fixture.length / 2)];
      const ms = BigInt((target.time + 120) * 1000);
      const id = ((ms - 1288834974657n) << 22n).toString();
      const before = candleXs(await trace(page));
      await page.route("https://api.fxtwitter.com/**", (route) => route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({
          tweet: { id, text: "Browser test tweet", author: { name: "Example", screen_name: "example" } },
        }),
      }));

      await page.getByRole("button", { name: "Tweet pin", exact: true }).first().click();
      const dialog = page.getByRole("dialog", { name: "Tweet pin" });
      const input = dialog.getByRole("textbox");
      await input.fill("invalid tweet");
      assert.equal(await dialog.getByRole("button", { name: "Pin on chart" }).isDisabled(), true);

      await input.fill("");
      await input.evaluate((el, text) => {
        const data = new DataTransfer();
        data.setData("text/plain", text);
        el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      }, `https://x.com/example/status/${id}\n\nBrowser test tweet`);
      await page.waitForFunction(() => document.querySelector(".tweet-paste")?.value.includes("Browser test tweet"));
      await dialog.getByRole("button", { name: "Pin on chart" }).click();

      const label = page.locator("svg text").filter({ hasText: "Browser test tweet" });
      await label.waitFor({ state: "visible" });
      const marker = await label.evaluate((el) => {
        const group = el.closest(".tweet-marker");
        const lines = [...group.querySelectorAll("line")];
        const clip = group.querySelector("clipPath rect");
        const connectors = [...group.querySelectorAll(".tweet-connector")];
        const connector = connectors[0];
        return {
          x: Number(lines[0].getAttribute("x1")),
          y2: Number(lines[0].getAttribute("y2")),
          clipHeight: clip ? Number(clip.getAttribute("height")) : null,
          connectorCount: connectors.length,
          points: connector.getAttribute("points").trim().split(/\s+/).map((p) => p.split(",").map(Number)),
          strokeWidth: connector.getAttribute("stroke-width"),
          dash: getComputedStyle(connector).strokeDasharray,
          pinY: Number(group.querySelector("circle").getAttribute("cy")),
        };
      });
      const index = Math.floor(fixture.length / 2);
      // The initial view shows the fixture bars; match the marker to the rendered candle.
      const nearest = before.reduce((best, x, i) =>
        Math.abs(x - marker.x) < Math.abs(before[best] - marker.x) ? i : best, 0);
      assert.ok(Math.abs(before[nearest] - marker.x) < 1.5, "marker aligns with a candle");

      // Pin a second tweet at an adjacent bar to verify relative placement.
      await page.getByRole("button", { name: "Tweet pin", exact: true }).first().click();
      await dialog.getByRole("textbox").fill(
        `${new Date(fixture[index + 1].time * 1000).toISOString()}\nAdjacent tweet`,
      );
      await dialog.getByRole("button", { name: "Pin on chart" }).click();
      const adjacent = page.locator("svg text").filter({ hasText: "Adjacent tweet" });
      await adjacent.waitFor();
      const adjacentX = await adjacent.evaluate((el) =>
        Number(el.closest(".tweet-marker").querySelector("line").getAttribute("x1")));
      assert.ok(Math.abs(adjacentX - marker.x - spacing(before)) < 1.5);

      // Derive the expected position from the last fixture bar and the last candle.
      const lastX = before.at(-1);
      const expected = lastX - (fixture.length - 1 - index) * spacing(before);
      assert.ok(Math.abs(marker.x - expected) < 1.5, `expected marker at ${expected}, got ${marker.x}`);

      const height = (await page.locator(".chart-host canvas").first().boundingBox()).height;
      assert.ok(marker.clipHeight > 0 && marker.clipHeight < height - 28, "tweet pin clipped to main pane");
      assert.equal(marker.y2, marker.clipHeight);
      assert.equal(marker.connectorCount, 1);
      assert.equal(marker.strokeWidth, "1");
      assert.equal(marker.dash, "none");
      assert.equal(marker.points.length, 3);
      assert.deepEqual(marker.points[0], [marker.x, marker.pinY]);
      assert.ok(Math.abs(marker.points[1][0] - expected) < 1.5, "connector reaches the corresponding candle");
      assert.equal(marker.points[2][0], marker.points[1][0]);
      assert.ok(Math.abs(marker.points[2][1] - (height - 28)) < 1, "connector ends at the time axis");
      assert.ok(marker.points[2][1] > marker.clipHeight, "connector crosses lower panes");

      const card = page.getByLabel("Dropped tweet", { exact: true });
      if (await card.isVisible()) await page.getByRole("button", { name: "Dismiss dropped tweet" }).click();
      // This price-anchored pin sits beneath the chart legend; click the visible connector.
      const svgBox = await page.locator(".draw-svg").first().boundingBox();
      await page.mouse.click(svgBox.x + marker.points[2][0], svgBox.y + marker.clipHeight - 10);
      await card.getByText("Example (@example)", { exact: true }).waitFor();
      assert.ok((await card.textContent()).includes("Browser test tweet"));
    }));

  await test("dropped tweet remains independent of the Bitcoin chart", () =>
    withApp(dev, {}, testTweetDrop));

  await test("mobile viewport layout", async () => {
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
      await withApp(dev, { viewport, isMobile: true, hasTouch: true }, async (page) => {
        await checkDefault(page);
        const result = await page.evaluate(() => {
          const rect = (selector) => {
            const el = document.querySelector(selector);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
          };
          return { center: rect(".lena-center"), chart: rect(".chart-host"), canvas: rect(".chart-host canvas") };
        });
        assert.ok(result.center && result.chart && result.canvas, JSON.stringify(result));
        assert.ok(result.chart.width >= viewport.width * 0.65, JSON.stringify(result));
        assert.ok(result.chart.height >= 150, JSON.stringify(result));
        assert.ok(result.canvas.x >= -1 && result.canvas.right <= viewport.width + 1, JSON.stringify(result));
        assert.ok(Math.abs(result.canvas.width - result.chart.width) <= 2, JSON.stringify(result));
      });
    }
  });

  await test("PNG export downloads the canvas image", () =>
    withApp(dev, {}, async (page) => {
      const dimensions = await page.locator(".chart-host canvas").first().evaluate((c) => ({
        width: c.width, height: c.height,
      }));
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Export chart PNG" }).click();
      const download = await downloadPromise;
      assert.match(download.suggestedFilename(), /\.png$/i);
      const file = path.join(temp, "chart.png");
      await download.saveAs(file);
      const png = fs.readFileSync(file);
      assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
      assert.equal(png.readUInt32BE(16), dimensions.width);
      assert.equal(png.readUInt32BE(20), dimensions.height);
      const colors = await page.evaluate(async (base64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${base64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        const seen = new Set();
        for (let i = 0; i < data.length; i += 16) seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
        const m = await import("/src/lib/chartSnapshot.ts");
        return { count: seen.size, empty: await m.downloadChartStagePng(null, "none.png") };
      }, png.toString("base64"));
      assert.ok(colors.count > 10, "exported image contains chart content");
      assert.equal(colors.empty, false);
    }));

  await test("linear, logarithmic, percentage, indexed, and inverted scales", () =>
    withApp(dev, {}, async (page) => {
      await isolated(page);
      const results = await page.evaluate(async () => {
        const { m, chart, candles, data } = window.__isolated;
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const out = {};
        for (const [name, mode] of Object.entries(m.PriceScaleMode)) {
          for (const invert of [false, true]) {
            chart.priceScale().applyOptions({ mode, invertScale: invert, autoScale: true });
            await frame();
            const values = [200, 300, 400, 500];
            const ys = values.map((v) => candles.priceToCoordinate(v));
            const inverse = ys.map((y) => candles.coordinateToPrice(y));
            out[`${name}-${invert}`] = {
              values, ys, inverse,
              text: window.__canvasTrace.text.map((t) => t.text),
            };
          }
        }
        return { out, first: data[0].close };
      });
      for (const [key, r] of Object.entries(results.out)) {
        r.ys.forEach((y, i) => {
          assert.ok(Number.isFinite(y), key);
          assert.ok(Math.abs(r.inverse[i] - r.values[i]) < 1e-6, `${key} round trip`);
          if (i) {
            if (key.endsWith("true")) assert.ok(y > r.ys[i - 1], key);
            else assert.ok(y < r.ys[i - 1], key);
          }
        });
      }
      const linear = results.out["Normal-false"].ys;
      assert.ok(Math.abs((linear[1] - linear[0]) - (linear[2] - linear[1])) < 1e-6);
      const log = results.out["Logarithmic-false"];
      const ratio = (Math.log(300) - Math.log(200)) / (Math.log(500) - Math.log(200));
      assert.ok(Math.abs((log.ys[1] - log.ys[0]) / (log.ys[3] - log.ys[0]) - ratio) < 1e-6);
      assert.ok(results.out["Percentage-false"].text.some((s) => s.includes("%")));
      assert.notDeepEqual(results.out["IndexTo100-false"].text, results.out["Normal-false"].text);
    }));

  await test("touch panning, pinch zoom, price axis, and pane resizing", () =>
    withApp(dev, { hasTouch: true }, async (page) => {
      await isolated(page);
      const cdp = await page.context().newCDPSession(page);
      const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
      const range = () => page.evaluate(() => window.__isolated.chart.timeScale().getVisibleLogicalRange());

      const initial = await range();
      await touch("touchStart", [[400, 200]]);
      await touch("touchMove", [[480, 200]]);
      await touch("touchEnd", []);
      await settle(page);
      const panned = await range();
      assert.ok(panned.from < initial.from, "touch drag pans left in time");
      assert.ok(Math.abs((panned.to - panned.from) - (initial.to - initial.from)) < 1e-6);

      await touch("touchStart", [[300, 200], [500, 200]]);
      await touch("touchMove", [[250, 200], [550, 200]]);
      await touch("touchEnd", []);
      await settle(page);
      const pinched = await range();
      assert.ok(pinched.to - pinched.from < panned.to - panned.from, "pinch zooms in");

      const priceDistance = () => page.evaluate(() => {
        const c = window.__isolated.candles;
        return Math.abs(c.priceToCoordinate(200) - c.priceToCoordinate(400));
      });
      const beforeAxis = await priceDistance();
      await page.mouse.move(890, 200);
      await page.mouse.down();
      await page.mouse.move(890, 280, { steps: 5 });
      await page.mouse.up();
      await settle(page);
      assert.ok(await priceDistance() < beforeAxis, "price axis drag changes scale");
      assert.equal(await page.evaluate(() => window.__isolated.chart.priceScale().options().autoScale), false);
      await page.mouse.dblclick(890, 200);
      await settle(page);
      assert.equal(await page.evaluate(() => window.__isolated.chart.priceScale().options().autoScale), true);

      const boundary = await page.evaluate(() => {
        const { chart, m, data } = window.__isolated;
        const pane = chart.addPane();
        const lower = chart.addSeries(m.LineSeries, {}, chart.panes().indexOf(pane));
        lower.setData(data.map((d) => ({ time: d.time, value: d.close })));
        return chart.panes()[0].getHeight();
      });
      await settle(page);
      await page.mouse.move(400, boundary);
      await page.mouse.down();
      await page.mouse.move(400, boundary - 100, { steps: 5 });
      await page.mouse.up();
      await settle(page);
      const after = await page.evaluate(() => window.__isolated.chart.panes().map((p) => p.getHeight()));
      assert.ok(Math.abs(after[0] - (boundary - 100)) < 2, `pane resized: ${boundary} -> ${after}`);
      await page.evaluate(() => {
        window.__isolated.chart.remove();
        window.__isolated.host.remove();
      });
    }));

  await test("watchlist favorites persist across reloads", () =>
    withApp(dev, {}, async (page) => {
      await page.locator('button[aria-label="Add BTCUSD to favorites"]').click();
      await page.locator('button[aria-label="Remove BTCUSD from favorites"]').waitFor();
      await page.getByRole("button", { name: "Remove symbol from favorites" }).waitFor();
      await page.reload();
      await page.locator('button[aria-label="Remove BTCUSD from favorites"]').waitFor();
      await page.getByRole("button", { name: "Favorites (1)" }).click();
      assert.equal(await page.locator(".watch-row").count(), 1);
      await page.getByRole("button", { name: "Remove symbol from favorites" }).click();
      await page.getByText("No favorite symbols").waitFor();
    }));
} finally {
  if (browser) await browser.close();
  if (dev) await dev.close();
  if (prod) await prod.close();
  fs.rmSync(temp, { recursive: true, force: true });
}

if (failures) process.exitCode = 1;
else console.log("smoke-canvas-browser: OK");
