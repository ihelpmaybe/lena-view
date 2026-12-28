import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { launchTestBrowser, startTestServer } from "./browser-test-helpers.mjs";

const id = "2137005833301201318";
const url = `https://x.com/StakeHEX5555/status/${id}`;
const posted = Number((BigInt(id) >> 22n) + 1288834974657n) / 1000;
const postedSec = Math.floor(posted);
const live = process.env.LENA_LIVE_TWEET === "1";
const imageUrl = "https://pbs.twimg.com/media/HagrLEfboAAP9Tx.jpg?name=orig";
const text = "I have a merch store i haven't revealed yet. Do you guys like calendars?  lolz";

const intervals = {
  "1s": 1, "5s": 5, "15s": 15, "30s": 30,
  "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800, "45m": 2700,
  "1H": 3600, "2H": 7200, "3H": 10800, "4H": 14400, "6H": 21600, "8H": 28800,
  "1D": 86400, "1W": 604800, "1M": 2592000, "3M": 7776000, "6M": 15552000, "12M": 31536000,
};

let server, browser;
const results = [];

async function inspect(page, interval, tweetId = id) {
  return page.evaluate(async ({ tweetId, step }) => {
    const svg = document.querySelector(".draw-svg");
    let props;
    const key = svg && Object.keys(svg).find((k) => k.startsWith("__reactFiber$"));
    for (let f = key ? svg[key] : null; f; f = f.return) {
      const p = f.memoizedProps;
      if (p && Array.isArray(p.drawings) && p.chart && p.series) { props = p; break; }
    }
    if (!props) return null;
    const drawing = props.drawings.find((d) => d.kind === "tweet" && d.tweet?.id === tweetId);
    const markers = [...document.querySelectorAll(".tweet-marker")];
    const index = drawing ? props.drawings.filter((d) => d.kind === "tweet" && !d.hidden).indexOf(drawing) : -1;
    const marker = markers[index];
    const canvas = document.querySelector(".chart-host canvas");
    const stage = document.querySelector(".lena-stage");
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom, right: r.right };
    };
    const time = drawing?.tweet?.postedAt;
    const bar = drawing ? props.bars.find((b) => b.time <= time && time < b.time + step) : null;
    const coords = await import("/src/chart/coords.ts");
    const candle = bar ? coords.chartToScreen(props.chart, props.series, {
      time: bar.time, price: (bar.high + bar.low) / 2,
    }, props.bars) : null;
    const connector = marker?.querySelector(".tweet-connector");
    return {
      legend: document.querySelector(".legend")?.textContent,
      drawing,
      count: markers.length,
      bar: bar ? { time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close } : null,
      candle,
      points: connector?.getAttribute("points").trim().split(/\s+/).map((p) => p.split(",").map(Number)),
      connectors: marker?.querySelectorAll(".tweet-connector").length,
      width: connector?.getAttribute("stroke-width"),
      dash: connector && getComputedStyle(connector).strokeDasharray,
      pin: rect(marker?.querySelector("circle")),
      pinY: marker ? Number(marker.querySelector("circle").getAttribute("cy")) : null,
      svg: rect(svg),
      canvas: rect(canvas),
      stage: rect(stage),
      axis: props.chart.panes().reduce((sum, p) => sum + p.getHeight(), 0),
      mainHeight: props.chart.panes()[0].getHeight(),
      bars: props.bars.length,
    };
  }, { tweetId, step: intervals[interval] });
}

async function drop(page, link, fraction = 0.35) {
  await page.locator(".chart-host canvas").first().evaluate((el, args) => {
    const r = el.getBoundingClientRect();
    const dt = new DataTransfer();
    dt.setData("text/uri-list", args.link);
    dt.setData("text/plain", args.link);
    for (const type of ["dragenter", "dragover", "drop"]) {
      el.dispatchEvent(new DragEvent(type, {
        bubbles: true, cancelable: true, dataTransfer: dt,
        clientX: r.x + r.width * args.fraction, clientY: r.y + r.height * 0.4,
      }));
    }
  }, { link, fraction });
}

async function chooseInterval(page, interval) {
  await page.getByRole("button", { name: "More intervals" }).click();
  const item = page.locator(".interval-menu [role=menuitem]").filter({
    has: page.locator(".hint").getByText(interval, { exact: true }),
  });
  await item.click();
  await page.waitForFunction((i) => {
    const t = document.querySelector(".legend")?.textContent ?? "";
    return t.startsWith(`BTCUSD · ${i}`);
  }, interval);
  await page.waitForTimeout(350);
}

async function dismiss(page) {
  const card = page.locator(".tweet-drop-card");
  if (await card.count()) {
    await card.getByRole("button", { name: /Dismiss/ }).click();
    await card.waitFor({ state: "hidden" });
  }
}

function check(s, step) {
  assert.ok(s?.drawing, "tweet drawing exists");
  assert.equal(s.count, 1, "one tweet marker");
  assert.equal(s.drawing.a.time, postedSec, "stored at posted timestamp");
  assert.equal(s.drawing.b.time, postedSec, "second point at posted timestamp");
  assert.ok(s.bar, "corresponding candle exists");
  assert.ok(s.bar.time <= postedSec && postedSec < s.bar.time + step, "candle contains posted time");
  assert.equal(s.connectors, 1);
  assert.equal(s.width, "1");
  assert.equal(s.dash, "none");
  assert.equal(s.points.length, 3);
  assert.ok(Math.abs(s.points[0][1] - s.pinY) < 0.1, "connector starts at pin");
  assert.ok(Math.abs(s.points[1][0] - s.candle.x) < 0.1 && Math.abs(s.points[1][1] - s.candle.y) < 0.1, "connector touches candle");
  assert.ok(Math.abs(s.points[2][1] - s.axis) < 0.1, "connector ends at time axis");
  for (let i = 1; i < s.points.length; i++) {
    assert.ok(s.points[i][1] >= s.points[i - 1][1] - 0.01, `connector does not double back: ${JSON.stringify(s.points)}`);
  }
  assert.ok(s.canvas.bottom <= s.stage.bottom + 1, "chart bottom is inside the stage");
  assert.ok(s.canvas.bottom <= 900, "chart bottom is inside the viewport");
  assert.ok(s.svg.y + s.axis <= s.stage.bottom - 27, "time axis is visible");
  assert.ok(s.pin.y >= s.stage.y && s.pin.bottom <= s.stage.bottom, "pin is vertically visible");
  assert.ok(s.pin.x >= s.canvas.x && s.pin.x <= s.canvas.right, "pin is horizontally visible");
}

try {
  server = await startTestServer("dev");
  browser = await launchTestBrowser();
  const selected = process.env.LENA_INTERVALS?.split(",") ?? Object.keys(intervals);

  for (const interval of selected) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    try {
      if (!live) {
        await page.route("https://api.fxtwitter.com/**", (route) => route.fulfill({
          status: 200, contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify({ code: 200, tweet: {
            id, text, author: { name: "Hexlena PulseAlot", screen_name: "StakeHEX5555" },
            media: { all: [{ type: "photo", url: imageUrl, altText: "December calendar" }] },
          } }),
        }));
        await page.route("https://pbs.twimg.com/**", (route) => route.fulfill({
          status: 200, contentType: "image/png",
          body: Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64"),
        }));
      }

      await page.goto(server.url, { waitUntil: "domcontentloaded" });
      await page.locator(".chart-host canvas").first().waitFor({ state: "visible" });
      await page.waitForFunction(() => document.querySelector(".legend")?.textContent.includes("BTCUSD"));
      await page.waitForTimeout(300);
      await chooseInterval(page, interval);
      await drop(page, url);

      const card = page.getByLabel("Dropped tweet", { exact: true });
      await card.getByText("Hexlena PulseAlot (@StakeHEX5555)", { exact: true }).waitFor();
      await card.locator(".tweet-preview-images img").waitFor();
      await page.waitForFunction(() => {
        const img = document.querySelector(".tweet-drop-card .tweet-preview-images img");
        return img && img.complete && img.naturalWidth > 0;
      });
      assert.ok((await card.textContent()).includes("I have a merch store"));
      assert.equal(await card.locator(".tweet-range-warning").count(), 0);
      await page.waitForTimeout(300);
      const step = intervals[interval];
      const initial = await inspect(page, interval);
      check(initial, step);

      await dismiss(page);
      await page.locator(".tweet-marker circle").click();
      await card.waitFor({ state: "visible" });
      assert.equal(await card.getByRole("link", { name: "Open original post" }).getAttribute("href"), url);
      assert.equal(await card.locator(".tweet-preview-images img").count(), 1);

      await dismiss(page);
      const pin = await page.locator(".tweet-marker circle").boundingBox();
      await page.mouse.move(pin.x + pin.width / 2, pin.y + pin.height / 2);
      await page.mouse.down();
      await page.mouse.move(pin.x - 140, pin.y + 80, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(150);
      check(await inspect(page, interval), step);

      await drop(page, url, 0.75);
      await page.waitForTimeout(250);
      check(await inspect(page, interval), step);

      await dismiss(page);
      // Pan the chart away, then use the preview's Show on chart button.
      const canvas = await page.locator(".chart-host canvas").first().boundingBox();
      await page.mouse.move(canvas.x + canvas.width * 0.25, canvas.y + canvas.height * 0.55);
      await page.mouse.down();
      await page.mouse.move(canvas.x + canvas.width * 0.9, canvas.y + canvas.height * 0.55, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(150);

      // Re-dropping opens the card without moving the marker.
      await drop(page, url, 0.2);
      await card.getByRole("button", { name: "Show on chart" }).click();
      await page.waitForTimeout(200);
      check(await inspect(page, interval), step);

      // Open the original post through the UI, intercepting the external page.
      if (!live) {
        await context.route("https://x.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Post</title>" }));
        const popupPromise = context.waitForEvent("page");
        await card.getByRole("link", { name: "Open original post" }).click();
        const popup = await popupPromise;
        await popup.waitForLoadState("domcontentloaded");
        assert.equal(popup.url(), url);
        await popup.close();
      }

      if (interval === "1H" || interval === "1D") {
        await page.screenshot({ path: path.join(os.tmpdir(), `lena-fixed-${interval}.png`) });
      }
      assert.deepEqual(errors, []);
      results.push({ interval, status: "PASS", candle: new Date(initial.bar.time * 1000).toISOString(), points: initial.points });
      console.log(`PASS ${interval}`);
    } catch (e) {
      results.push({ interval, status: "FAIL", error: String(e) });
      console.error(`FAIL ${interval}:`, e);
      await page.screenshot({ path: path.join(os.tmpdir(), `lena-failed-${interval}.png`) }).catch(() => {});
    } finally {
      await context.close();
    }
  }
  fs.writeFileSync(path.join(os.tmpdir(), "lena-tweet-timelines.json"), JSON.stringify(results, null, 2));
  if (results.some((r) => r.status !== "PASS")) process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
}
