import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { startTestServer } from "./browser-test-helpers.mjs";

let server;
let browser;
let failed = 0;

try {
  const requested = process.env.LENA_TEST_URL;
  server = requested ? { url: requested, close: async () => {} } : await startTestServer("dev");
  browser = await chromium.launch({
    headless: true,
    channel: process.env.LENA_BROWSER_CHANNEL || "msedge",
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.protocol === "data:" || url.protocol === "blob:") {
      return route.continue();
    }
    return route.abort();
  });

  await page.goto(server.url);
  await page.locator(".symbol-chip").waitFor();

  const sidebar = page.getByRole("complementary", { name: "Right panel" });
  const tab = async (name) => {
    await page.getByRole("tab", { name, exact: true }).click();
  };
  const stored = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "null"), key);
  const reload = async () => {
    await page.reload();
    await page.locator(".symbol-chip").waitFor();
  };
  const selectSymbol = async (symbol) => {
    await page.locator(".symbol-chip").click();
    const dialog = page.getByRole("dialog", { name: "Symbol Search" });
    await dialog.getByRole("option").filter({ has: page.locator(".watch-sym", { hasText: new RegExp(`^${symbol}`) }) }).first().click();
    await page.waitForFunction(
      (s) => document.querySelector(".symbol-chip")?.textContent?.startsWith(s),
      symbol,
    );
  };

  async function test(name, fn) {
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      failed++;
      console.error(`not ok - ${name}\n${error.stack || error}`);
      const file = path.join(os.tmpdir(), `lena-local-desk-failure-${name.split(" ")[0]}.png`);
      await page.screenshot({ path: file }).catch(() => {});
      console.error(`Screenshot: ${file}`);
      await reload().catch(() => {});
    }
  }

  await test("35 indicator packs", async () => {
    await page.getByRole("button", { name: "Indicators", exact: true }).click();
    await page.getByRole("tab", { name: "My packs" }).click();
    await page.getByLabel("Indicator pack name").fill("Browser pack");
    await page.getByRole("button", { name: "Save current indicators" }).click();
    await page.getByRole("button", { name: "Apply pack Browser pack" }).waitFor();
    await page.getByRole("tab", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: /Momentum pack/ }).click();
    await page.getByRole("tab", { name: "Active (6)" }).waitFor();
    await page.getByRole("button", { name: "Close", exact: true }).click();

    await reload();
    await page.getByRole("button", { name: "Indicators", exact: true }).click();
    await page.getByRole("tab", { name: "My packs" }).click();
    await page.getByRole("button", { name: "Apply pack Browser pack" }).click();
    await page.getByRole("tab", { name: "Active (3)" }).waitFor();
    await page.getByRole("button", { name: "Delete pack Browser pack" }).click();
    await page.getByText("No saved indicator packs yet.").waitFor();
    await page.getByRole("button", { name: "Close", exact: true }).click();
  });

  await test("36 price-cross alert builder", async () => {
    await tab("Alerts");
    await sidebar.locator("summary", { hasText: "Price-cross condition builder" }).click();
    const form = page.getByRole("form", { name: "Price-cross condition builder" });
    await form.getByLabel("Condition 1 price", { exact: true }).fill("123456");
    await form.getByRole("button", { name: "Add condition" }).click();
    await form.getByLabel("Trigger when").selectOption("any");
    await form.getByLabel("Condition 2 crossing").selectOption("below");
    await form.getByLabel("Condition 2 price", { exact: true }).fill("1");
    await form.getByLabel("Alert name (optional)").fill("Browser cross");
    await form.getByRole("button", { name: "Create alert" }).click();
    await sidebar.getByText("Browser cross", { exact: true }).waitFor();
    await page.waitForFunction(() =>
      (JSON.parse(localStorage.getItem("lena-view.alerts.v1") || "[]")).some(
        (a) => a.title === "Browser cross" && a.rule?.type === "price_cross_group",
      ),
    );
    await reload();
    await tab("Alerts");
    await sidebar.getByRole("button", { name: "Edit Browser cross" }).click();
    await form.getByLabel("Condition 1 price", { exact: true }).fill("123457");
    await form.getByRole("button", { name: "Update alert" }).click();
    await sidebar.getByText(/123457/).waitFor();
    await sidebar.getByRole("button", { name: "Disable Browser cross" }).click();
    await sidebar.getByRole("button", { name: "Enable Browser cross" }).waitFor();
  });

  await test("37 named layouts", async () => {
    await page.getByRole("button", { name: "Chart layout", exact: true }).click();
    await page.getByRole("menuitem", { name: /Dual pane/ }).click();
    await page.getByRole("button", { name: "Chart layout", exact: true }).click();
    await page.getByLabel("Layout name", { exact: true }).fill("Browser layout");
    await page.getByRole("button", { name: "Save layout", exact: true }).click();
    await page.getByRole("button", { name: "Load layout Browser layout" }).waitFor();
    await page.getByRole("menuitem", { name: "Single chart" }).click();
    await selectSymbol("ETHUSD");

    await reload();
    await page.getByRole("button", { name: "Chart layout", exact: true }).click();
    await page.getByRole("button", { name: "Load layout Browser layout" }).click();
    await page.waitForFunction(() => document.querySelector(".symbol-chip")?.textContent?.startsWith("BTCUSD"));
    assert.equal(await page.locator(".chart-canvas-shell").count(), 2);
    await page.getByRole("button", { name: "Chart layout: Browser layout" }).waitFor();

    await page.getByRole("button", { name: "Chart layout", exact: true }).click();
    await page.getByRole("button", { name: "Delete layout Browser layout" }).click();
    await page.getByText("No saved layouts yet.").waitFor();
    await page.getByRole("menuitem", { name: "Single chart" }).click();
  });

  await test("38 visible-range volume profile", async () => {
    await page.locator(".scale-gear").first().click();
    await page.getByRole("menuitemcheckbox", { name: "Visible range volume profile" }).click();
    const profile = page.locator("svg.visible-vp");
    await profile.waitFor();
    await page.keyboard.press("Escape");

    const snapshot = () => profile.locator("rect").evaluateAll((els) =>
      els.map((e) => `${e.getAttribute("y")}:${e.getAttribute("height")}:${e.getAttribute("width")}`).join("|"),
    );
    const before = await snapshot();
    const downloadPromise = page.waitForEvent("download");
    const gear = page.locator(".scale-gear").first();
    if ((await gear.getAttribute("aria-expanded")) !== "true") await gear.click();
    await page.getByRole("menuitem", { name: "Export profile bins (JSON)" }).click();
    const download = await downloadPromise;
    const readDownload = async (d) => {
      const stream = await d.createReadStream();
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    };
    const first = await readDownload(download);

    const chart = page.locator(".chart-canvas-shell").first();
    const box = await chart.boundingBox();
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4);
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(700);

    await gear.click();
    const secondPromise = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: "Export profile bins (JSON)" }).click();
    const second = await readDownload(await secondPromise);
    const volume = (doc) => doc.bins.reduce((sum, b) => sum + b.volume, 0);
    assert.notEqual(Math.round(volume(first)), Math.round(volume(second)));
    assert.notEqual(await snapshot(), before);

    await gear.click();
    await page.getByRole("menuitemcheckbox", { name: "Visible range volume profile" }).click();
    await profile.waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Indicators", exact: true }).click();
    await page.getByLabel("Search indicators").fill("Volume Profile Visible Range");
    await page.getByRole("button", { name: "Volume Profile Visible Range", exact: true }).click();
    await profile.waitFor();
  });

  await test("40 symbol metadata", async () => {
    await tab("Details");
    const section = page.getByRole("region", { name: "Symbol metadata" });
    await section.getByText("Cryptocurrency", { exact: true }).waitFor();
    await page.getByRole("region", { name: "Loaded series" }).getByText("First bar").waitFor();
    await section.getByRole("button", { name: "Edit metadata" }).click();
    await section.getByLabel("Description").fill("My local Bitcoin description");
    await section.getByRole("button", { name: "Save metadata" }).click();
    await reload();
    await tab("Details");
    await section.getByText("My local Bitcoin description").waitFor();
    await selectSymbol("AAPL");
    await section.getByText("Stock", { exact: true }).waitFor();
    assert.equal(await section.getByText("My local Bitcoin description").count(), 0);
    await selectSymbol("BTCUSD");
  });

  await test("41 local market movers", async () => {
    await tab("Hotlist");
    const section = page.getByRole("region", { name: "Local market movers" });
    await section.locator("tbody tr").first().waitFor();
    const changes = async () =>
      (await section.locator("tbody tr td:nth-child(3)").allTextContents()).map(Number.parseFloat);
    await section.getByRole("button", { name: "Gainers", exact: true }).click();
    const gainers = await changes();
    assert.ok(gainers.every((n) => n >= 0));
    assert.deepEqual(gainers, [...gainers].sort((a, b) => b - a));
    await section.getByRole("button", { name: "Losers", exact: true }).click();
    const losers = await changes();
    assert.ok(losers.every((n) => n <= 0));
    assert.deepEqual(losers, [...losers].sort((a, b) => a - b));
    await section.getByRole("button", { name: "Biggest moves", exact: true }).click();
    await section.getByLabel("Exchange").selectOption("NASDAQ");
    assert.equal(await section.locator("tbody tr").count(), 4);
    await section.getByLabel("Period").selectOption("5");
    await section.getByRole("button", { name: "Open NVDA" }).click();
    await page.waitForFunction(() => document.querySelector(".symbol-chip")?.textContent?.startsWith("NVDA"));
    await selectSymbol("BTCUSD");
  });

  await test("42 custom intervals", async () => {
    await page.getByRole("button", { name: "More intervals" }).click();
    const form = page.getByRole("form", { name: "Custom interval" });
    await form.getByLabel("Minutes").fill("0");
    await form.getByLabel("Seconds").fill("0");
    await form.getByRole("button", { name: "Apply interval" }).click();
    await form.getByRole("alert").waitFor();
    await form.getByLabel("Minutes").fill("2");
    await form.getByLabel("Seconds").fill("30");
    await form.getByRole("button", { name: "Apply interval" }).click();
    await page.getByRole("button", { name: "More intervals" }).getByText("2:30").waitFor();
    await tab("Details");
    await page.locator(".detail-block").getByText("150s", { exact: true }).waitFor();
    await page.locator(".tb-btn", { hasText: /^1H$/ }).click();
    await page.getByRole("button", { name: "More intervals" }).click();
    await page.getByRole("list", { name: "Recent custom intervals" }).getByRole("button", { name: "2:30", exact: true }).click();
    await page.getByRole("button", { name: "More intervals" }).getByText("2:30").waitFor();
    await page.locator(".tb-btn", { hasText: /^1H$/ }).click();
  });

  await test("51 local news", async () => {
    await tab("News");
    const section = page.getByRole("region", { name: "Local news" });
    await section.getByText("No news yet. Add a headline or import a file.").waitFor();
    assert.equal(await section.getByText(/Fed speakers/).count(), 0);
    await section.locator("summary", { hasText: "Configure news source" }).click();
    await section.getByLabel("Source name").fill("Offline source");
    await section.getByRole("button", { name: "Save source" }).click();
    const rss = `<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title><item><title>Imported RSS headline</title><pubDate>Mon, 05 Jan 2026 10:00:00 GMT</pubDate><description>Local description</description><link>https://example.com/article</link></item></channel></rss>`;
    await section.getByLabel("Import news file").setInputFiles({
      name: "news.rss", mimeType: "application/rss+xml", buffer: Buffer.from(rss),
    });
    await section.getByText("Imported RSS headline").waitFor();
    await section.getByText(/Offline source ·/).waitFor();

    await section.getByLabel("Import news file").setInputFiles({
      name: "news.atom",
      mimeType: "application/atom+xml",
      buffer: Buffer.from(`<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom</title><entry><title>Imported Atom headline</title><updated>2026-01-06T10:00:00Z</updated></entry></feed>`),
    });
    await section.getByText("Imported Atom headline").waitFor();

    await section.getByRole("button", { name: "Add news" }).click();
    await section.getByLabel("Headline", { exact: true }).fill("Manual headline");
    await section.getByRole("button", { name: "Save news" }).click();
    await section.getByRole("button", { name: "Edit news Manual headline" }).click();
    await section.getByLabel("Headline", { exact: true }).fill("Edited headline");
    await section.getByRole("button", { name: "Save news" }).click();
    await reload();
    await tab("News");
    await section.getByText("Edited headline", { exact: true }).waitFor();
    await section.getByRole("button", { name: "Delete news Edited headline" }).click();
    assert.equal((await stored("lena-view.local-news.v1")).length, 2);
  });

  await test("52 local calendar", async () => {
    await tab("Calendar");
    const section = page.getByRole("region", { name: "Local calendar" });
    await section.getByText(/No scheduled events/).waitFor();
    await section.getByRole("button", { name: "Add event" }).click();
    const form = page.getByRole("form", { name: "Calendar event editor" });
    await form.getByLabel("Event", { exact: true }).fill("Local meeting");
    await form.getByLabel("Date and time").fill("2027-01-05T10:30");
    await form.getByLabel("Impact").selectOption("high");
    await form.getByRole("button", { name: "Save event" }).click();
    await section.getByRole("button", { name: "Edit event Local meeting" }).click();
    await form.getByLabel("Actual").fill("Done");
    await form.getByRole("button", { name: "Save event" }).click();
    await reload();
    await tab("Calendar");
    await section.getByText(/Actual: Done/).waitFor();
    await section.getByLabel("Filter by impact").selectOption("low");
    await section.getByText("No events match these filters.").waitFor();
    await section.getByLabel("Filter by impact").selectOption("");
    await section.locator("summary", { hasText: "Import or export events" }).click();
    await section.getByLabel("Import calendar JSON").setInputFiles({
      name: "calendar.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify([{ title: "Imported event", date: "2027-01-04T09:00:00Z", impact: "low" }])),
    });
    await section.getByText("Imported event", { exact: true }).waitFor();
    await section.getByRole("button", { name: "Delete event Local meeting" }).click();
    assert.equal((await stored("lena-view.local-calendar.v1")).length, 1);
  });

  await test("53 local ideas", async () => {
    await tab("Ideas");
    const section = page.getByRole("region", { name: "My ideas" });
    await section.getByText("No ideas saved yet. Create your first idea.").waitFor();
    await section.getByRole("button", { name: "New idea" }).click();
    const form = page.getByRole("form", { name: "Idea editor" });
    await form.getByLabel("Title").fill("My breakout");
    await form.getByLabel("Symbol").fill("ETHUSD");
    await form.getByLabel("Direction").selectOption("Long");
    await form.locator("textarea").fill("Watch the upper range.");
    await form.getByRole("button", { name: "Save idea" }).click();
    await reload();
    await tab("Ideas");
    await section.getByText("My breakout", { exact: true }).waitFor();
    await section.getByRole("button", { name: "Edit idea My breakout" }).click();
    await form.locator("textarea").fill("Wait for a retest.");
    await form.getByRole("button", { name: "Save idea" }).click();
    await section.getByText("Wait for a retest.").waitFor();
    await section.getByRole("button", { name: "ETHUSD", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".symbol-chip")?.textContent?.startsWith("ETHUSD"));
    await section.getByRole("button", { name: "Delete idea My breakout" }).click();
    await section.getByText("No ideas saved yet. Create your first idea.").waitFor();
  });

  await test("99 symbol-specific alerts", async () => {
    await selectSymbol("SOLUSD");
    await tab("Alerts");
    await sidebar.getByText("No alerts for SOLUSD. Create an alert to watch this symbol.").waitFor();
    assert.equal(await sidebar.getByText(/BTCUSD demo alerts/).count(), 0);
    assert.equal(await sidebar.locator(".alert-item").count(), 0);
    await selectSymbol("BTCUSD");
    await sidebar.locator(".alert-item").first().waitFor();
    const alerts = await stored("lena-view.alerts.v1");
    assert.ok(alerts.some((a) => a.symbol === "BTCUSD"));
  });

  await page.setViewportSize({ width: 800, height: 900 });
  await test("narrow panels", async () => {
    for (const name of ["Details", "Hotlist", "News", "Calendar", "Ideas", "Alerts"]) {
      await tab(name);
      await page.waitForTimeout(150);
      const overflow = await page.locator(".right-body").evaluate((el) => el.scrollWidth - el.clientWidth);
      assert.ok(overflow <= 2, `${name} overflows horizontally by ${overflow}px`);
    }
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await test("mobile interval menu", async () => {
    const button = page.getByRole("button", { name: "More intervals" });
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await page.waitForTimeout(300);
    // The existing mobile toolbar closes its menu when it scrolls the button into view.
    if ((await button.getAttribute("aria-expanded")) !== "true") await button.click();
    const form = page.getByRole("form", { name: "Custom interval" });
    await form.waitFor();
    const box = await form.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 390, "Custom interval form fits the mobile viewport");
    await form.getByLabel("Seconds").fill("20");
    await form.getByLabel("Minutes").fill("0");
    await form.getByRole("button", { name: "Apply interval" }).click();
    await page.getByRole("button", { name: "More intervals" }).getByText("20s").waitFor();
  });

  assert.deepEqual(errors, [], `Browser errors: ${errors.join("\n")}`);
} catch (error) {
  failed++;
  console.error(error);
} finally {
  await browser?.close();
  await server?.close();
}

if (failed) process.exitCode = 1;
