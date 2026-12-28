import assert from "node:assert/strict";
import { launchTestBrowser, startTestServer } from "./browser-test-helpers.mjs";

let browser;
let server;
const errors = [];

async function settle(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(120);
}

async function open(init) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    window.__offscreen = { created: 0, strokes: 0, fills: 0, texts: [] };
    if (typeof OffscreenCanvas !== "undefined") {
      const Original = window.OffscreenCanvas;
      window.OffscreenCanvas = class extends Original {
        constructor(...args) {
          super(...args);
          window.__offscreen.created++;
        }
      };
      const p = OffscreenCanvasRenderingContext2D.prototype;
      for (const [name, key] of [["stroke", "strokes"], ["fill", "fills"]]) {
        const original = p[name];
        p[name] = function (...args) {
          window.__offscreen[key]++;
          return original.apply(this, args);
        };
      }
      const fillText = p.fillText;
      p.fillText = function (...args) {
        window.__offscreen.texts.push(String(args[0]));
        return fillText.apply(this, args);
      };
    }
  });
  if (init) await page.addInitScript(init);
  await page.goto(server.url, { waitUntil: "domcontentloaded" });
  await page.locator(".chart-host canvas").first().waitFor();
  await page.waitForTimeout(500);
  return { context, page };
}

async function choose(page, group, item) {
  const rail = page.getByRole("complementary", { name: "Drawing tools" });
  await rail.getByRole("button", { name: group, exact: true }).first().click({ button: "right" });
  await rail.getByRole("menuitem", { name: item, exact: true }).click();
  await settle(page);
}

async function chartBox(page) {
  const box = await page.locator(".chart-host").first().boundingBox();
  assert.ok(box);
  return box;
}

async function placeVwap(page, fraction = 0.3) {
  await choose(page, "Measure", "Anchored VWAP");
  const box = await chartBox(page);
  await page.mouse.click(box.x + box.width * fraction, box.y + box.height * 0.3);
  await page.locator('svg.draw-svg [data-drawing-kind="anchoredVwap"]').first().waitFor({ state: "attached" });
  await settle(page);
}

const toggleName = "Offscreen canvas drawing layer (experimental)";

async function setToggle(page, on) {
  await page.getByRole("button", { name: "Chart settings", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Chart settings" });
  await dialog.getByRole("switch", { name: toggleName }).setChecked(on);
  await dialog.getByRole("button", { name: "OK", exact: true }).click();
  await settle(page);
}

async function state(page) {
  return page.evaluate(() => {
    const svg = document.querySelector("svg.draw-svg");
    const canvas = document.querySelector("canvas.draw-offscreen");
    let pixels = 0;
    if (canvas) {
      const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) pixels++;
    }
    return {
      renderer: svg?.getAttribute("data-drawing-renderer") ?? null,
      opacity: svg ? getComputedStyle(svg).opacity : null,
      canvas: Boolean(canvas),
      pixels,
      width: canvas?.width ?? 0,
      height: canvas?.height ?? 0,
      cssWidth: svg?.getBoundingClientRect().width ?? 0,
      stored: localStorage.getItem("lena-view.offscreen-draw.v1"),
      image: canvas?.toDataURL() ?? null,
    };
  });
}

async function vwapPoint(page, fraction = 0.5) {
  return page.locator('svg.draw-svg [data-drawing-kind="anchoredVwap"]').last().evaluate((g, f) => {
    const line = g.querySelectorAll("polyline")[1];
    const pts = line.getAttribute("points").trim().split(/\s+/).map((p) => p.split(",").map(Number));
    const i = Math.min(pts.length - 2, Math.floor((pts.length - 1) * f));
    const r = g.ownerSVGElement.getBoundingClientRect();
    return {
      x: r.left + (pts[i][0] + pts[i + 1][0]) / 2,
      y: r.top + (pts[i][1] + pts[i + 1][1]) / 2,
      start: pts[0],
      points: line.getAttribute("points"),
    };
  }, fraction);
}

async function dragVwap(page, dx) {
  const p = await vwapPoint(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + dx / 2, p.y, { steps: 5 });
  await page.mouse.move(p.x + dx, p.y, { steps: 5 });
  await page.mouse.up();
  await settle(page);
  const after = await vwapPoint(page);
  assert.notEqual(after.start[0], p.start[0], "dragging moves the VWAP anchor");
  assert.notEqual(after.points, p.points, "dragging recalculates VWAP");
  return after;
}

try {
  browser = await launchTestBrowser();
  server = await startTestServer("dev");

  {
    const { context, page } = await open();
    await placeVwap(page);
    let s = await state(page);
    assert.equal(s.canvas, false);
    assert.equal(s.opacity, "1");
    const label = await page.locator('[data-drawing-kind="anchoredVwap"] text').textContent();
    assert.match(label, /^Anchored VWAP /);
    await dragVwap(page, 60);
    assert.equal(
      await page.locator('[data-drawing-kind="anchoredVwap"] > line').count(),
      1,
      "selected VWAP shows anchor guide",
    );
    console.log("PASS 39: toolbar placement, rendering, selection, and dragging");

    await setToggle(page, true);
    await page.locator('svg.draw-svg[data-drawing-renderer="offscreen"]').waitFor({ state: "attached" });
    s = await state(page);
    assert.equal(s.canvas, true);
    assert.equal(s.opacity, "0");
    assert.ok(s.pixels > 100, `offscreen canvas has pixels: ${s.pixels}`);
    assert.equal(s.stored, "1");
    assert.equal(s.width, Math.round(s.cssWidth * 1.5));
    const trace = await page.evaluate(() => window.__offscreen);
    assert.ok(trace.created > 0 && trace.strokes > 0 && trace.fills > 0);
    assert.ok(trace.texts.some((t) => t.startsWith("Anchored VWAP")));

    const before = s.image;
    await dragVwap(page, -40);
    s = await state(page);
    assert.notEqual(s.image, before, "canvas updates after dragging");

    // Create additional drawings while the experimental renderer is active.
    const box = await chartBox(page);
    await choose(page, "Rectangle", "Circle");
    await page.mouse.click(box.x + box.width * 0.55, box.y + box.height * 0.2);
    await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.28, { steps: 4 });
    await settle(page);
    assert.equal(await page.locator("svg.draw-svg .ghost").count(), 1);
    assert.equal((await state(page)).renderer, "offscreen");
    await page.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.28);
    await page.locator('svg.draw-svg > [data-drawing-kind="circle"]').waitFor({ state: "attached" });

    await choose(page, "Icon", "Arrow");
    await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.12);
    await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.18);
    await settle(page);

    await choose(page, "Measure", "Fixed Range VP");
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.15);
    await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.35);
    await settle(page);

    await choose(page, "Icon", "Icon");
    await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.55);
    await settle(page);

    s = await state(page);
    assert.equal(s.renderer, "offscreen", "all drawing types render offscreen");

    // Compare the offscreen output with the browser's own rasterization of the SVG.
    const comparison = await page.evaluate(async () => {
      const svg = document.querySelector("svg.draw-svg");
      const canvas = document.querySelector("canvas.draw-offscreen");
      const clone = svg.cloneNode(true);
      clone.removeAttribute("style");
      const r = svg.getBoundingClientRect();
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("width", String(r.width));
      clone.setAttribute("height", String(r.height));
      clone.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
      const originals = [svg, ...svg.querySelectorAll("*")];
      const copies = [clone, ...clone.querySelectorAll("*")];
      originals.forEach((el, i) => {
        const cs = getComputedStyle(el);
        if (el.localName === "text") {
          copies[i].style.fontFamily = cs.fontFamily;
          copies[i].style.fontSize = cs.fontSize;
        }
      });
      const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const ref = document.createElement("canvas");
        ref.width = canvas.width;
        ref.height = canvas.height;
        const ctx = ref.getContext("2d");
        ctx.drawImage(img, 0, 0, ref.width, ref.height);
        const a = ctx.getImageData(0, 0, ref.width, ref.height).data;
        const b = canvas.getContext("2d").getImageData(0, 0, ref.width, ref.height).data;
        let diff = 0;
        let total = 0;
        for (let i = 3; i < a.length; i += 4) {
          diff += Math.abs(a[i] - b[i]);
          total += Math.max(a[i], b[i]);
        }
        return { ratio: diff / Math.max(1, total), tags: [...new Set([...svg.querySelectorAll("*")].map((e) => e.localName))] };
      } finally {
        URL.revokeObjectURL(url);
      }
    });
    console.log("SVG comparison:", JSON.stringify(comparison));
    assert.ok(comparison.ratio < 0.2, `offscreen output differs from SVG: ${comparison.ratio}`);

    if (process.env.LENA_TEST_SCREENSHOT) {
      await page.screenshot({ path: process.env.LENA_TEST_SCREENSHOT });
    }

    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.65);
    const zoomBefore = (await state(page)).image;
    await page.mouse.wheel(0, -300);
    await settle(page);
    assert.notEqual((await state(page)).image, zoomBefore, "canvas updates on zoom");

    await page.setViewportSize({ width: 1200, height: 800 });
    await settle(page);
    s = await state(page);
    assert.equal(s.width, Math.round(s.cssWidth * 1.5), "canvas follows resize");

    // Right-click a drawing to verify the context menu still works.
    const circle = await page.locator('[data-drawing-kind="circle"] circle').first().evaluate((el) => {
      const r = el.ownerSVGElement.getBoundingClientRect();
      return { x: r.left + Number(el.getAttribute("cx")), y: r.top + Number(el.getAttribute("cy")) };
    });
    await page.mouse.click(circle.x, circle.y);
    await settle(page);
    assert.equal(await page.locator('[data-drawing-kind="circle"] line').count(), 1, "circle selected");
    await page.mouse.click(circle.x, circle.y, { button: "right" });
    await settle(page);
    await page.locator(".ctx-menu").getByText("Remove selected", { exact: true }).waitFor();
    await page.keyboard.press("Escape");

    await setToggle(page, false);
    s = await state(page);
    assert.equal(s.canvas, false);
    assert.equal(s.opacity, "1");
    assert.equal(s.stored, "0");

    await setToggle(page, true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator(".chart-host canvas").first().waitFor();
    await page.waitForTimeout(500);
    await placeVwap(page);
    await page.locator('svg.draw-svg[data-drawing-renderer="offscreen"]').waitFor({ state: "attached" });
    assert.equal((await state(page)).stored, "1");

    const p = await vwapPoint(page);
    await page.mouse.click(p.x, p.y);
    await page.keyboard.press("Delete");
    await settle(page);
    assert.equal(await page.locator('[data-drawing-kind="anchoredVwap"]').count(), 0, "delete removes drawing");
    assert.equal(await page.locator("canvas.draw-offscreen").count(), 0);
    console.log("PASS 44: offscreen rendering, interaction, resize, persistence, and disabling");
    await context.close();
  }

  {
    const { context, page } = await open(() => {
      localStorage.setItem("lena-view.offscreen-draw.v1", "1");
      Object.defineProperty(window, "OffscreenCanvas", { value: undefined, configurable: true });
    });
    await placeVwap(page);
    const s = await state(page);
    assert.equal(s.canvas, false);
    assert.equal(s.opacity, "1");
    await dragVwap(page, 50);
    await page.getByRole("button", { name: "Chart settings", exact: true }).click();
    const toggle = page.getByRole("switch", { name: toggleName });
    assert.equal(await toggle.isDisabled(), true);
    assert.equal(await toggle.isChecked(), false);
    await page.getByText("OffscreenCanvas is unavailable in this browser. Drawings use SVG.").waitFor();
    console.log("PASS 44: unsupported browser falls back to interactive SVG");
    await context.close();
  }

  {
    const { context, page } = await open(() => {
      localStorage.setItem("lena-view.offscreen-draw.v1", "1");
      OffscreenCanvas.prototype.getContext = function () { return null; };
    });
    await placeVwap(page);
    const s = await state(page);
    assert.equal(s.canvas, false);
    assert.equal(s.opacity, "1");
    await dragVwap(page, 50);
    console.log("PASS 44: unavailable offscreen context falls back to SVG");
    await context.close();
  }

  assert.deepEqual(errors, []);
  console.log("smoke-drawing-vwap-offscreen-browser: OK");
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
}
