import assert from "node:assert/strict";
import { launchTestBrowser, startTestServer } from "./browser-test-helpers.mjs";

const posted = Date.parse("2024-12-07T18:00:00Z");
const makeId = (offset) => ((BigInt(posted + offset * 60000) - 1288834974657n) << 22n).toString();
const parentId = makeId(-1);
const dropId = makeId(0);
const pasteId = makeId(1);
const directId = makeId(2);
const fallbackId = makeId(3);
const offlineId = makeId(4);
const link = (id) => `https://x.com/gardener/status/${id}`;

const tweets = new Map([
  [parentId, {
    id: parentId,
    text: "What did everyone plant this spring?",
    author: { name: "Neighbor", screen_name: "neighbor" },
  }],
  [dropId, {
    id: dropId,
    text: "@neighbor Planted tulips this morning.",
    author: { name: "Garden Writer", screen_name: "gardener" },
    replying_to: "neighbor",
    replying_to_status: parentId,
    quote: {
      id: makeId(-2),
      text: "Spring starts today.",
      author: { name: "Weather Desk", screen_name: "weatherdesk" },
    },
    media: { all: [{ type: "photo", altText: "Yellow tulips" }] },
  }],
  [pasteId, {
    id: pasteId,
    text: "The roses are blooming.",
    author: { name: "Garden Writer", screen_name: "gardener" },
  }],
  [directId, {
    id: directId,
    text: "Watered the seedlings.",
    author: { name: "Garden Writer", screen_name: "gardener" },
  }],
]);

let server;
let browser;
try {
  server = await startTestServer("dev");
  browser = await launchTestBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.route("https://api.fxtwitter.com/**", (route) => {
    const id = new URL(route.request().url()).pathname.split("/").pop();
    const tweet = tweets.get(id);
    return route.fulfill({
      status: tweet ? 200 : 404,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(tweet ? { code: 200, tweet } : { code: 404 }),
    });
  });
  await page.route("https://publish.x.com/**", (route) => {
    const url = new URL(route.request().url()).searchParams.get("url") ?? "";
    const ok = url.includes(fallbackId);
    return route.fulfill({
      status: ok ? 200 : 404,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(ok ? {
        author_name: "Fallback Author",
        author_url: "https://x.com/gardener",
        html: '<blockquote class="twitter-tweet"><p>Seeds &amp; soil<br>Second line</p>— Fallback Author</blockquote>',
      } : {}),
    });
  });

  await page.goto(server.url, { waitUntil: "domcontentloaded" });
  const canvas = page.locator(".chart-host canvas").first();
  await canvas.waitFor({ state: "visible" });
  await page.waitForFunction(() => document.querySelector(".legend")?.textContent.includes("BTCUSD"));
  await page.waitForTimeout(500);
  const box = await canvas.boundingBox();
  assert.ok(box);

  const drop = async (id) => canvas.evaluate((el, args) => {
    const dt = new DataTransfer();
    dt.setData("text/uri-list", args.url);
    dt.setData("text/plain", args.url);
    for (const type of ["dragover", "drop"]) {
      el.dispatchEvent(new DragEvent(type, {
        bubbles: true, cancelable: true, dataTransfer: dt, clientX: args.x, clientY: args.y,
      }));
    }
  }, { url: link(id), x: box.x + box.width * 0.4, y: box.y + box.height * 0.4 });

  const card = page.getByLabel("Dropped tweet", { exact: true });
  await drop(dropId);
  await card.getByText("Garden Writer (@gardener)", { exact: true }).waitFor();
  const dropped = await card.textContent();
  for (const expected of [
    "@neighbor Planted tulips this morning.",
    "Replying to @neighbor",
    "Neighbor (@neighbor)",
    "What did everyone plant this spring?",
    "Weather Desk (@weatherdesk)",
    "Spring starts today.",
    "Image: Yellow tulips",
    "Posted",
    "Pinned on timeline",
  ]) assert.ok(dropped.includes(expected), `preview missing: ${expected}\n${dropped}`);
  assert.ok(!dropped.includes(link(dropId)), "preview displays content instead of the raw link");
  assert.doesNotMatch(dropped, /BTC|Bitcoin/i);
  await page.locator("svg text").filter({ hasText: "Planted tulips" }).waitFor();
  console.log("PASS bare dropped link shows author, text, and conversation context");

  await page.getByRole("button", { name: "Tweet pin", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Tweet pin" });
  await dialog.getByRole("textbox").fill(link(pasteId));
  await dialog.getByText("The roses are blooming.", { exact: true }).waitFor();
  assert.match(await dialog.textContent(), /Garden Writer \(@gardener\)/);
  await dialog.getByRole("button", { name: "Pin on chart" }).click();
  await page.locator("svg text").filter({ hasText: "The roses are blooming." }).waitFor();
  console.log("PASS paste dialog shows and pins tweet content");

  await page.evaluate((url) => {
    const data = new DataTransfer();
    data.setData("text/plain", url);
    document.body.dispatchEvent(new ClipboardEvent("paste", {
      clipboardData: data, bubbles: true, cancelable: true,
    }));
  }, link(directId));
  await card.getByText("Watered the seedlings.", { exact: true }).waitFor();
  assert.match(await card.textContent(), /Garden Writer \(@gardener\)/);
  console.log("PASS direct paste onto the desk shows tweet content");

  await drop(fallbackId);
  await card.getByText("Fallback Author (@gardener)", { exact: true }).waitFor();
  assert.match(await card.textContent(), /Seeds & soil\nSecond line/);
  console.log("PASS X oEmbed fallback");

  await drop(offlineId);
  await card.getByText(/Could not load this post/).waitFor();
  assert.ok(!(await card.textContent()).includes(link(offlineId)));
  assert.equal(await card.getByRole("link", { name: "Open original post" }).getAttribute("href"), link(offlineId));
  tweets.set(offlineId, {
    id: offlineId,
    text: "Recovered after reconnecting.",
    author: { name: "Garden Writer", screen_name: "gardener" },
  });
  await card.getByRole("button", { name: "Retry", exact: true }).click();
  await card.getByText("Recovered after reconnecting.", { exact: true }).waitFor();
  await page.locator("svg text").filter({ hasText: "Recovered after reconnecting." }).waitFor();
  console.log("PASS unavailable tweet keeps its pin and can be retried");

  assert.deepEqual(errors, []);
  console.log("smoke-tweet-preview-browser: OK");
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
}
