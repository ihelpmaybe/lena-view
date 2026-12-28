import assert from "node:assert/strict";

export async function testTweetDrop(page) {
  const legend = await page.locator(".legend").first().textContent();
  assert.match(legend ?? "", /BTCUSD/);

  const posted = Date.parse("2024-12-07T18:00:00Z");
  const id = ((BigInt(posted) - 1288834974657n) << 22n).toString();
  const url = `https://x.com/gardener/status/${id}`;
  const text = "Planted tulips in the garden this morning";

  const content = {
    authorName: "Garden Writer",
    authorHandle: "gardener",
    text,
  };
  await page.route("https://api.fxtwitter.com/**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: { "access-control-allow-origin": "*" },
    body: JSON.stringify({
      code: 200,
      tweet: {
        id,
        text,
        author: { name: content.authorName, screen_name: content.authorHandle },
      },
    }),
  }));
  await page.route("https://publish.x.com/**", (route) => route.abort());

  const canvas = page.locator(".chart-host canvas").first();
  await canvas.waitFor({ state: "visible" });
  await page.waitForTimeout(300);
  const box = await canvas.boundingBox();
  assert.ok(box);

  const drop = async (selector, x, y, data) => page.locator(selector).first().evaluate(
    (el, args) => {
      const dt = new DataTransfer();
      for (const [type, value] of Object.entries(args.data)) dt.setData(type, value);
      const options = {
        bubbles: true, cancelable: true, dataTransfer: dt,
        clientX: args.x, clientY: args.y,
      };
      const over = new DragEvent("dragover", options);
      el.dispatchEvent(over);
      const dropped = new DragEvent("drop", options);
      el.dispatchEvent(dropped);
      return { overPrevented: over.defaultPrevented, dropPrevented: dropped.defaultPrevented };
    },
    { x, y, data },
  );

  const x = box.x + box.width * 0.35;
  const y = box.y + box.height * 0.4;
  const result = await drop(".chart-host canvas", x, y, {
    "text/uri-list": url,
    "text/plain": `${url}\n${text}`,
  });
  assert.deepEqual(result, { overPrevented: true, dropPrevented: true });

  const marker = page.locator("svg text").filter({ hasText: text });
  await marker.waitFor({ state: "visible" });
  const card = page.getByLabel("Dropped tweet", { exact: true });
  await card.waitFor({ state: "visible" });
  await card.getByText("Garden Writer (@gardener)", { exact: true }).waitFor();
  const cardText = await card.textContent();
  assert.ok(cardText.includes(text));
  assert.doesNotMatch(cardText, /BTC|Bitcoin/i);
  assert.equal(await card.getByRole("link", { name: "Open original post" }).getAttribute("href"), url);

  const tweetMarker = page.locator(".tweet-marker").filter({ has: page.locator("text").filter({ hasText: text }) });
  const markerX = async () => tweetMarker.evaluate((el) =>
    el.querySelector("line").getBoundingClientRect().left);
  const firstX = await markerX();
  const pinned = `${new Date(posted).toISOString().slice(0, 19).replace("T", " ")} UTC`;
  assert.ok((await card.textContent()).includes(`Pinned on timeline ${pinned}`), "marker uses the tweet's posted time");

  const dismiss = async () => {
    await page.getByRole("button", { name: "Dismiss dropped tweet" }).click();
    await card.waitFor({ state: "hidden" });
  };
  await dismiss();
  await tweetMarker.locator("circle").click();
  await card.getByText("Garden Writer (@gardener)", { exact: true }).waitFor();
  assert.ok((await card.textContent()).includes(text));
  assert.equal(await page.locator(".tweet-drop-card").count(), 1);

  await dismiss();
  const pin = await tweetMarker.locator("circle").boundingBox();
  assert.ok(pin);
  await page.mouse.move(pin.x + pin.width / 2, pin.y + pin.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, pin.y + 60, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  assert.ok(Math.abs((await markerX()) - firstX) < 1, "dragging does not move the tweet marker");
  if (await card.isVisible()) await dismiss();

  // Dropping the same tweet again keeps its original timeline position.
  const secondX = box.x + box.width * 0.65;
  await drop(".chart-host canvas", secondX, y, {
    "text/html": `<a href="${url}">${text}</a>`,
  });
  await page.waitForTimeout(200);
  assert.equal(await marker.count(), 1);
  assert.ok(Math.abs((await markerX()) - firstX) < 1, "repeated drop keeps the original position");
  assert.match(await page.locator(".legend").first().textContent(), /BTCUSD/);

  // Other drawing objects remain draggable.
  await dismiss();
  await page.keyboard.press("j");
  const verticalX = box.x + box.width * 0.7;
  await page.mouse.click(verticalX, box.y + box.height * 0.55);
  const vertical = page.locator(".draw-svg > g:not(.ghost):not(.tweet-marker)").filter({
    has: page.locator("circle"),
  }).first();
  await vertical.waitFor({ state: "attached" });
  await page.keyboard.press("Escape");
  const verticalBefore = await vertical.locator("line").first().evaluate((el) => Number(el.getAttribute("x1")));
  const circle = await vertical.locator("circle").boundingBox();
  assert.ok(circle);
  const vx = circle.x + circle.width / 2;
  const vy = box.y + box.height * 0.65;
  await page.mouse.move(vx, vy);
  await page.mouse.down();
  await page.mouse.move(vx - 80, vy, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const verticalAfter = await vertical.locator("line").first().evaluate((el) => Number(el.getAttribute("x1")));
  assert.ok(Math.abs(verticalAfter - verticalBefore) > 20, `vertical line remains draggable: ${verticalBefore} -> ${verticalAfter}`);
  assert.ok(Math.abs((await markerX()) - firstX) < 1, "tweet stays fixed while other drawings move");

  await tweetMarker.locator("text:not(.tweet-timestamp)").click();
  await card.getByText("Garden Writer (@gardener)", { exact: true }).waitFor();

  await page.getByText("Object tree", { exact: true }).first().click();
  const details = page.getByLabel("Tweet details", { exact: true });
  await details.waitFor({ state: "visible" });
  assert.doesNotMatch(await details.textContent(), /BTC|Bitcoin/i);

  const copied = await page.evaluate(async () => {
    let value = "";
    const clipboard = navigator.clipboard;
    const original = clipboard.writeText;
    Object.defineProperty(clipboard, "writeText", {
      configurable: true,
      value: async (v) => { value = v; },
    });
    try {
      const button = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Copy JSON");
      button.click();
      await new Promise((r) => setTimeout(r, 50));
    } finally {
      delete clipboard.writeText;
      if (clipboard.writeText !== original) clipboard.writeText = original;
    }
    return value;
  });
  const drawings = JSON.parse(copied).drawings;
  const saved = drawings.find((d) => d.url === url);
  assert.ok(saved, "dropped tweet is stored");
  assert.deepEqual(saved.tweet, { id, url, text, postedAt: posted / 1000, content });
  assert.doesNotMatch(JSON.stringify(saved), /BTC|Bitcoin/i);
  assert.equal(saved.symbol, undefined);

  // The same independent tweet remains available when viewing another symbol.
  await page.getByText("Watchlist", { exact: true }).first().click();
  await page.locator(".watch-row").filter({ hasText: "ETHUSD" }).locator(".watch-sym").click();
  await page.waitForFunction(() => document.querySelector(".legend")?.textContent.includes("ETHUSD"));
  await marker.waitFor({ state: "visible" });
  assert.doesNotMatch(await card.textContent(), /BTC|Bitcoin|ETH/i);

  await drop(".chart-host canvas", x, y, { "text/uri-list": "https://example.com/not-a-tweet" });
  await page.getByText(/Drop an X or Twitter post link/).waitFor();
  assert.equal(await marker.count(), 1);
}
