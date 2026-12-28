import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { launchTestBrowser, startTestServer } from "./browser-test-helpers.mjs";

const id = "2137005833301201318";
const url = `https://x.com/StakeHEX5555/status/${id}`;
const posted = Math.floor(Number((BigInt(id) >> 22n) + 1288834974657n) / 1000);
const expected = `${new Date(posted * 1000).toISOString().slice(0, 19).replace("T", " ")} UTC`;

let server, browser;
try {
  server = await startTestServer("dev");
  browser = await launchTestBrowser();
  for (const timezoneId of ["America/Denver", "Asia/Tokyo", "UTC"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    try {
      await page.route("https://api.fxtwitter.com/**", (route) => route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({ code: 200, tweet: {
          id, text: "UTC tweet test",
          author: { name: "Hexlena PulseAlot", screen_name: "StakeHEX5555" },
        } }),
      }));
      await page.goto(server.url);
      await page.locator(".chart-host canvas").first().waitFor();
      await page.waitForFunction(() => document.querySelector(".legend")?.textContent.includes("BTCUSD"));
      await page.waitForTimeout(300);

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

      const card = page.getByLabel("Dropped tweet", { exact: true });
      await card.getByText("UTC tweet test", { exact: true }).waitFor();

      for (const interval of ["1s", "1m", "1H", "4H", "1D", "1W", "1M"]) {
        await page.getByRole("button", { name: "More intervals" }).click();
        await page.locator(".interval-menu [role=menuitem]").filter({
          has: page.locator(".hint").getByText(interval, { exact: true }),
        }).click();
        await page.waitForFunction((i) => document.querySelector(".legend")?.textContent.startsWith(`BTCUSD · ${i}`), interval);
        await page.waitForTimeout(400);
        await card.getByRole("button", { name: "Show on chart" }).click();
        await page.waitForTimeout(200);

        const content = await card.textContent();
        assert.ok(content.includes(`Posted ${expected}`), content);
        assert.ok(content.includes(`Pinned on timeline ${expected}`), content);
        assert.equal(await page.locator(".tweet-marker .tweet-timestamp").textContent(), expected);

        await card.getByRole("button", { name: "Dismiss dropped tweet" }).click();
        await page.locator(".tweet-marker circle").click();
        await card.waitFor({ state: "visible" });
        assert.ok((await card.textContent()).includes(`Posted ${expected}`));
      }

      await page.getByText("Object tree", { exact: true }).first().click();
      const details = page.getByLabel("Tweet details", { exact: true });
      await details.waitFor({ state: "visible" });
      assert.ok((await details.textContent()).includes(`Posted ${expected}`));
      assert.ok((await details.textContent()).includes(`Pinned on timeline ${expected}`));
      assert.ok((await page.locator(".tree-drawing-label").allTextContents()).some((t) => t.includes(expected)));

      await card.getByRole("button", { name: "Dismiss dropped tweet" }).click();
      await page.getByRole("button", { name: "Tweet pin", exact: true }).first().click();
      const dialog = page.getByRole("dialog", { name: "Tweet pin" });
      await dialog.getByRole("textbox").fill(url);
      await dialog.getByText(expected, { exact: true }).waitFor();
      await dialog.getByRole("button", { name: "Close", exact: true }).click();

      await page.locator(".tweet-marker circle").click();
      await card.waitFor({ state: "visible" });
      if (timezoneId === "Asia/Tokyo") {
        await page.screenshot({ path: path.join(os.tmpdir(), "lena-tweet-utc.png") });
      }
      assert.deepEqual(errors, []);
      console.log(`PASS ${timezoneId}: ${expected}`);
    } finally {
      await context.close();
    }
  }
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
}
