import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { launchTestBrowser, root, startTestServer } from "./browser-test-helpers.mjs";

const id = "2137005833301201318";
const url = `https://x.com/StakeHEX5555/status/${id}`;
const posted = Math.floor(Number((BigInt(id) >> 22n) + 1288834974657n) / 1000);
let server, browser;

async function state(page) {
  return page.evaluate(() => {
    const root = document.querySelector("#root");
    const key = Object.keys(root).find((k) => k.startsWith("__reactContainer$"));
    const stack = [root[key]];
    while (stack.length) {
      const f = stack.pop();
      if (!f) continue;
      const desk = f.memoizedProps?.desk;
      if (desk && Array.isArray(desk.drawings) && typeof desk.applyCsvBars === "function") {
        return {
          interval: desk.interval,
          drawings: desk.drawings.filter((d) => d.kind === "tweet").map((d) => ({
            time: d.a.time, postedAt: d.tweet?.postedAt,
          })),
        };
      }
      stack.push(f.child, f.sibling);
    }
    return null;
  });
}

try {
  server = await startTestServer("dev");
  browser = await launchTestBrowser();
  for (const mode of ["paste", "dialog", "custom"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    try {
      if (process.env.LENA_LIVE_TWEET !== "1") {
        await page.route("https://api.fxtwitter.com/**", (route) => route.fulfill({
          status: 200, contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify({ code: 200, tweet: {
            id, text: "I have a merch store i haven't revealed yet.",
            author: { name: "Hexlena PulseAlot", screen_name: "StakeHEX5555" },
            media: { all: [{ type: "photo", url: "https://pbs.twimg.com/media/HagrLEfboAAP9Tx.jpg" }] },
          } }),
        }));
        await page.route("https://pbs.twimg.com/**", (route) => route.fulfill({
          status: 200, contentType: "image/gif",
          body: Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64"),
        }));
      }
      await page.goto(server.url);
      await page.locator(".chart-host canvas").first().waitFor();
      await page.waitForFunction(() => document.querySelector(".legend")?.textContent.includes("BTCUSD"));
      await page.waitForTimeout(400);

      if (mode === "custom") {
        const fixture = JSON.parse(fs.readFileSync(path.join(root, "fixtures/ohlc/BTCUSD-1H.json"), "utf8")).bars;
        await page.evaluate((bars) => {
          const root = document.querySelector("#root");
          const key = Object.keys(root).find((k) => k.startsWith("__reactContainer$"));
          const stack = [root[key]];
          while (stack.length) {
            const f = stack.pop();
            if (!f) continue;
            const desk = f.memoizedProps?.desk;
            if (desk?.applyCsvBars) {
              desk.applyCsvBars(bars, "limited.csv");
              return;
            }
            stack.push(f.child, f.sibling);
          }
          throw new Error("Desk not found");
        }, fixture);
        await page.waitForTimeout(700);
      }

      if (mode === "dialog") {
        await page.getByRole("button", { name: "Tweet pin", exact: true }).first().click();
        const dialog = page.getByRole("dialog", { name: "Tweet pin" });
        await dialog.getByRole("textbox").fill(url);
        await dialog.locator(".tweet-preview-images img").waitFor();
        await dialog.getByRole("button", { name: "Pin on chart" }).click();
      } else {
        await page.evaluate((url) => {
          const data = new DataTransfer();
          data.setData("text/plain", url);
          document.body.dispatchEvent(new ClipboardEvent("paste", {
            clipboardData: data, bubbles: true, cancelable: true,
          }));
        }, url);
      }

      const card = page.getByLabel("Dropped tweet", { exact: true });
      await card.locator(".tweet-preview-images img").waitFor();
      await page.waitForTimeout(700);
      let s = await state(page);
      assert.deepEqual(s.drawings, [{ time: posted, postedAt: posted }]);

      if (mode === "custom") {
        const warning = card.getByRole("alert");
        await warning.waitFor();
        assert.match(await warning.textContent(), /No candle is available/);
        assert.equal(await page.locator(".tweet-demo-data-note").count(), 0);
        await card.getByRole("button", { name: "Show on chart" }).click();
        assert.deepEqual((await state(page)).drawings, [{ time: posted, postedAt: posted }]);
      } else {
        assert.equal(await card.getByRole("alert").count(), 0);
        await card.getByRole("button", { name: "Dismiss dropped tweet" }).click();
        await page.locator(".tweet-marker circle").click();
        await card.waitFor();

        // Switch timeframes and return to the same tweet.
        for (const interval of ["1D", "4H", "1H"]) {
          await page.locator(".lena-topbar .tb-btn").filter({ hasText: new RegExp(`^${interval}$`) }).first().click();
          await page.waitForFunction((i) => document.querySelector(".legend")?.textContent.startsWith(`BTCUSD · ${i}`), interval);
          await page.waitForTimeout(500);
          await card.getByRole("button", { name: "Show on chart" }).click();
          await page.waitForTimeout(300);
          s = await state(page);
          assert.deepEqual(s.drawings, [{ time: posted, postedAt: posted }]);
          const points = await page.locator(".tweet-connector").getAttribute("points");
          const parsed = points.trim().split(/\s+/).map((p) => p.split(",").map(Number));
          assert.equal(parsed.length, 3, `${mode} ${interval}: ${points}`);
          assert.ok(parsed[0][1] <= parsed[1][1] && parsed[1][1] <= parsed[2][1]);
          await card.getByRole("button", { name: "Dismiss dropped tweet" }).click();
          await page.locator(".tweet-marker circle").click();
          await card.waitFor();
        }
        await page.screenshot({ path: path.join(os.tmpdir(), `lena-fixed-${mode}.png`) });
      }
      assert.deepEqual(errors, []);
      console.log(`PASS ${mode}`);
    } finally {
      await context.close();
    }
  }
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
}
