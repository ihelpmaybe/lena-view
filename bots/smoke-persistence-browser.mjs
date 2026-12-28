import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { launchTestBrowser, startTestServer } from "./browser-test-helpers.mjs";

const id = "2137005833301201318";
const url = `https://x.com/StakeHEX5555/status/${id}`;
const posted = Math.floor(Number((BigInt(id) >> 22n) + 1288834974657n) / 1000);
const expected = `${new Date(posted * 1000).toISOString().slice(0, 19).replace("T", " ")} UTC`;
const prefix = "lena-view:desk:v1:";

let server, browser;
try {
  server = await startTestServer("dev");
  browser = await launchTestBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  let requests = 0;
  await page.route("https://api.fxtwitter.com/**", (route) => {
    requests++;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ code: 200, tweet: {
        id, text: "Persistent tweet test",
        author: { name: "Hexlena PulseAlot", screen_name: "StakeHEX5555" },
        media: { photos: [{ type: "photo", url: "https://pbs.twimg.com/media/test.png" }] },
      } }),
    });
  });
  await page.route("https://pbs.twimg.com/**", (route) => route.fulfill({
    status: 200, contentType: "image/png",
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAAgAFhY8PYggAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ", "base64"),
  }));

  const stored = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), prefix + key);
  const ready = async () => {
    await page.locator(".chart-host canvas").first().waitFor();
    await page.waitForFunction(() => document.querySelector(".legend")?.textContent.includes("·"));
    await page.waitForTimeout(500);
  };
  const reload = async () => {
    await page.reload();
    await ready();
  };
  const drop = async () => {
    await page.locator(".chart-host canvas").first().evaluate((el, url) => {
      const r = el.getBoundingClientRect();
      const dt = new DataTransfer();
      dt.setData("text/uri-list", url);
      for (const type of ["dragover", "drop"]) {
        el.dispatchEvent(new DragEvent(type, {
          bubbles: true, cancelable: true, dataTransfer: dt,
          clientX: r.x + r.width * 0.4, clientY: r.y + r.height * 0.4,
        }));
      }
    }, url);
  };

  await page.goto(server.url);
  await ready();

  await page.locator('button.rail-btn[title="Trend Line"]').first().click();
  await page.waitForTimeout(300);
  let box = await page.locator(".chart-host").first().boundingBox();
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.45);
  await page.waitForTimeout(150);
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.35);
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k) || "[]").some((d) => d.kind === "trend"), prefix + "drawings");

  await drop();
  const card = page.getByLabel("Dropped tweet", { exact: true });
  await card.getByText("Persistent tweet test", { exact: true }).waitFor();
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k) || "[]").some((d) => d.tweet?.content), prefix + "drawings");
  await card.getByRole("button", { name: "Dismiss dropped tweet" }).click();
  await page.waitForTimeout(400);

  const before = await stored("drawings");
  assert.equal(before.length, 2);
  assert.equal(before.find((d) => d.kind === "tweet").tweet.postedAt, posted);
  const markerBefore = await page.locator(".tweet-marker circle").boundingBox();
  assert.ok(markerBefore, "tweet marker should be visible before reload");
  const viewBefore = await stored("viewports");
  assert.ok(viewBefore);

  await page.getByRole("tab", { name: "Notes", exact: true }).click();
  await page.getByLabel("Local scratch notes").fill("Notes that survive refresh");
  await page.getByRole("button", { name: "Cycle bottom dock height" }).click();
  await page.getByText("Object tree", { exact: true }).first().click();
  await page.waitForTimeout(300);
  const panelBefore = {
    bottomOpen: await stored("bottomOpen"),
    bottomTab: await stored("bottomTab"),
    bottomHeight: await stored("bottomHeight"),
    rightTab: await stored("rightTab"),
  };
  const markerPosition = await page.locator(".tweet-marker circle").boundingBox();

  await reload();
  assert.deepEqual(await stored("drawings"), before);
  assert.equal(await page.locator(".tweet-marker").count(), 1);
  assert.equal(await page.locator(".tweet-marker .tweet-timestamp").textContent(), expected);
  assert.equal(await page.getByLabel("Local scratch notes").inputValue(), "Notes that survive refresh");
  for (const [key, value] of Object.entries(panelBefore)) assert.deepEqual(await stored(key), value, key);
  assert.equal(await page.getByRole("tab", { name: "Notes", exact: true }).getAttribute("aria-selected"), "true");
  assert.ok((await page.locator(".tree-drawing-label").count()) >= 2);
  assert.deepEqual(await stored("viewports"), viewBefore);
  const markerAfter = await page.locator(".tweet-marker circle").boundingBox();
  assert.ok(markerAfter && markerPosition);
  assert.ok(Math.abs(markerAfter.x - markerPosition.x) < 3, `marker x ${markerPosition.x} -> ${markerAfter.x}`);

  const requestsBefore = requests;
  await page.locator(".tweet-marker circle").click();
  await card.getByText("Persistent tweet test", { exact: true }).waitFor();
  assert.ok((await card.textContent()).includes(`Posted ${expected}`));
  assert.equal(requests, requestsBefore, "saved tweet content should be reused");
  await page.screenshot({ path: path.join(os.tmpdir(), "lena-persistence.png") });
  await card.getByRole("button", { name: "Dismiss dropped tweet" }).click();

  await drop();
  await page.waitForTimeout(300);
  assert.equal((await stored("drawings")).length, 2);
  await card.getByRole("button", { name: "Dismiss dropped tweet" }).click();

  await page.getByRole("button", { name: "More intervals" }).click();
  await page.locator(".interval-menu [role=menuitem]").filter({
    has: page.locator(".hint").getByText("4H", { exact: true }),
  }).click();
  await page.waitForFunction(() => document.querySelector(".legend")?.textContent.startsWith("BTCUSD · 4H"));
  await page.waitForTimeout(300);
  await reload();
  assert.ok((await page.locator(".legend").first().textContent()).startsWith("BTCUSD · 4H"));
  assert.equal((await stored("drawings")).length, 2);

  // Delete the tweet through the object tree and confirm deletion persists.
  const tweetRow = page.locator('[role="button"]').filter({
    has: page.locator(".tree-drawing-label").filter({ hasText: expected }),
  });
  await tweetRow.getByRole("button", { name: /^Remove / }).click();
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k) || "[]").length === 1, prefix + "drawings");
  await reload();
  assert.deepEqual((await stored("drawings")).map((d) => d.kind), ["trend"]);
  assert.equal(await page.locator(".tweet-marker").count(), 0);

  await page.getByRole("tab", { name: "Series info", exact: true }).click();
  const csv = ["time,open,high,low,close,volume"];
  for (let i = 0; i < 100; i++) csv.push(`${1700000000 + i * 3600},100,110,90,105,1000`);
  await page.getByLabel("Choose OHLC CSV file").setInputFiles({
    name: "saved.csv", mimeType: "text/csv", buffer: Buffer.from(csv.join("\n")),
  });
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k) || "null")?.label === "saved.csv", prefix + "csv");
  await reload();
  assert.equal((await stored("csv")).bars.length, 100);
  await page.getByText(/saved\.csv/).first().waitFor();

  // Large imports fall back to IndexedDB when localStorage is full.
  await page.evaluate((k) => {
    const original = Storage.prototype.setItem;
    window.restoreStorage = () => { Storage.prototype.setItem = original; };
    Storage.prototype.setItem = function (key, value) {
      if (key === k && value.length > 100) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.call(this, key, value);
    };
  }, prefix + "csv");
  await page.getByLabel("Choose OHLC CSV file").setInputFiles({
    name: "large.csv", mimeType: "text/csv", buffer: Buffer.from(csv.join("\n")),
  });
  await page.waitForFunction((k) => localStorage.getItem(k) === '"indexeddb"', prefix + "csv");
  await reload();
  await page.getByText(/large\.csv/).first().waitFor();

  // Corrupt saved values should not prevent the app from loading.
  await page.evaluate((p) => {
    localStorage.setItem(p + "drawings", "{broken");
    localStorage.setItem(p + "interval", '"invalid"');
    localStorage.setItem(p + "rightTab", '"invalid"');
  }, prefix);
  await reload();
  assert.equal(await page.locator(".tweet-marker").count(), 0);
  assert.ok((await page.locator(".legend").first().textContent()).includes("1H"));

  assert.deepEqual(errors, []);
  console.log("PASS persistence: tweets, timestamps, drawings, viewport, panels, notes, timeframe, CSV, corrupt storage");
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
}
