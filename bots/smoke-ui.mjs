#!/usr/bin/env node
/**
 * Smoker UI — prefers Playwright when Chromium is installed; otherwise
 * hits the live desk HTML and records gaps, and reminds to run in-page crawl.
 */
import {
  exitIfKnownFailFixture,
  markPass,
  readQueue,
  exitIfBlockingHighs,
  upsertFinding,
  writeQueue,
} from "./queue-lib.mjs";

const BOT = "smokerUi";
import { ensureTestServer, launchTestBrowser } from "./browser-test-helpers.mjs";
import { testTweetDrop } from "./tweet-drop-test.mjs";

let BASE = process.env.LENA_URL || "http://127.0.0.1:5190/";

async function report(q, ok, check, detail, severity = "high") {
  if (ok) markPass(q, BOT, check);
  else
    upsertFinding(q, {
      bot: BOT,
      check,
      detail,
      severity,
    });
}

async function smokeHttp(q) {
  let html = "";
  try {
    const res = await fetch(BASE);
    html = await res.text();
    await report(q, res.ok, "desk-http", `status=${res.status}`);
  } catch (e) {
    await report(q, false, "desk-http", String(e));
    return;
  }
  await report(q, /Lena View|lena-view|root/i.test(html), "desk-shell", "index has root mount");
  await report(
    q,
    /src\/main\.tsx|\/assets\//.test(html),
    "desk-bundle",
    "dev or built assets referenced",
    "med",
  );
}

async function smokePlaywright(q) {
  try {
    await import("playwright");
  } catch {
    await report(q, false, "playwright-import", "playwright package missing", "med");
    return false;
  }

  let browser;
  try {
    browser = await launchTestBrowser();
  } catch (e) {
    console.warn(
      `smokerUi: Playwright Chromium not available (${String(e).slice(0, 120)}). ` +
        "HTTP checks still run; install chromium or start the desk and re-run smoke:ui.",
    );
    await report(
      q,
      false,
      "playwright-chromium",
      `Chromium launch failed: ${String(e).slice(0, 200)}`,
      "med",
    );
    return false;
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));

  try {
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector(".lena-stage, .chart-wrap, .lena-chart", {
      state: "visible",
      timeout: 30000,
    });
    await report(q, true, "playwright-chromium", "launched");
    await report(q, true, "chart-mount", "chart shell present");

    // Interval change
    const before = await page.locator(".legend .sym").first().textContent();
    await page.getByRole("button", { name: "1D", exact: true }).first().click();
    await page.waitForTimeout(600);
    const after = await page.locator(".legend .sym").first().textContent();
    await report(
      q,
      !!(after && after.includes("1D")),
      "interval-click-1D",
      `legend before=${before} after=${after}`,
    );

    // Scale ⚙ menu → Log
    const gear = page.locator(".scale-gear");
    await report(q, (await gear.count()) > 0, "scale-gear", "⚙ in bottom-right corner");
    if ((await gear.count()) > 0) {
      await gear.first().click();
      await page.waitForTimeout(150);
      const logItem = page.locator(".scale-menu .menu-item", { hasText: "Log scale" });
      await report(q, (await logItem.count()) > 0, "scale-menu-log", "Log scale in cog menu");
      if ((await logItem.count()) > 0) {
        const before = await logItem.first().evaluate((el) => el.classList.contains("active"));
        await logItem.first().click();
        await page.waitForTimeout(200);
        const after = await logItem.first().evaluate((el) => el.classList.contains("active"));
        await report(q, before !== after, "scale-log-toggle", `menu Log ${before}→${after}`);
      }
    }

    // Drawing tool + two clicks on chart
    const trend = page.locator('.rail-btn[title="Trend Line"], .rail-btn').filter({ hasText: "" }).first();
    // click first rail tool group trend — title tooltip
    const trendBtn = page.locator('button.rail-btn[title="Trend Line"]');
    if ((await trendBtn.count()) > 0) {
      await trendBtn.click();
      await page.waitForTimeout(200);
      const hint = page.locator(".draw-hint");
      await report(q, (await hint.count()) > 0, "draw-hint", "hint visible after selecting trend");
      const box = await page.locator(".chart-host").boundingBox();
      if (box) {
        await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4);
        await page.waitForTimeout(150);
        await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.3);
        await page.waitForTimeout(400);
      }
      const status = await page.locator(".status-bar").textContent();
      await report(
        q,
        /drawing|trend|1 drawing/i.test(status || ""),
        "draw-trend-two-click",
        `status=${status}`,
      );
    } else {
      await report(q, false, "draw-trend-button", "Trend Line rail button not found");
    }

    // Indicators modal
    const indBtn = page.getByRole("button", { name: /Indicators/i }).first();
    if ((await indBtn.count()) > 0) {
      await indBtn.click();
      await page.waitForTimeout(300);
      const dialog = page.locator(".ind-modal");
      await dialog.waitFor({ state: "visible", timeout: 10000 });
      await dialog.getByRole("tab", { name: "Add", exact: true }).click();
      await dialog.getByRole("textbox", { name: "Search indicators" }).fill("RSI");
      const rsi = dialog.locator("button.menu-item").filter({
        has: page.locator("span", { hasText: /^RSI$/ }),
      }).first();
      if ((await rsi.count()) > 0) {
        if ((await rsi.getAttribute("aria-pressed")) !== "true") await rsi.click();
        await page.waitForTimeout(500);
        const legend = await page.locator(".legend").textContent();
        await report(q, /RSI/i.test(legend || ""), "indicator-rsi", `legend=${legend}`);
      } else {
        await report(q, false, "indicator-rsi-btn", "RSI not in indicator modal");
      }
      await page.keyboard.press("Escape");
    } else {
      await report(q, false, "indicators-button", "Indicators toolbar button missing");
    }

    const dropPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await dropPage.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
      await dropPage.waitForFunction(
        () => document.querySelector(".legend")?.textContent.includes("BTCUSD"),
        null,
        { timeout: 15000 },
      );
      await dropPage.waitForTimeout(1000);
      await testTweetDrop(dropPage);
      await report(q, true, "tweet-drop", "independent tweet pinned to dropped timeline position");
    } catch (e) {
      await report(q, false, "tweet-drop", String(e).slice(0, 500));
    } finally {
      await dropPage.close();
    }

    await report(q, errors.length === 0, "page-errors", errors.slice(0, 3).join(" | ") || "none");
  } catch (e) {
    await report(q, false, "playwright-run", String(e).slice(0, 300));
  } finally {
    await browser.close();
  }
  return true;
}

async function main() {
  exitIfKnownFailFixture(BOT);
  const q = readQueue();
  q.bots.smokerUi = {
    status: "running",
    lastRun: new Date().toISOString(),
    found: 0,
    ok: 0,
  };
  writeQueue(q);

  let server;
  try {
    server = await ensureTestServer(process.env.LENA_URL);
    BASE = server.url;
  } catch (e) {
    await report(q, false, "desk-http", String(e));
  }
  try {
    await smokeHttp(q);
    await smokePlaywright(q);
  } finally {
    if (server) await server.close();
  }

  // recount
  const openUi = q.items.filter((i) => i.bot === BOT && i.status === "open");
  const okApprox = Math.max(0, 8 - openUi.length);
  q.bots.smokerUi = {
    status: openUi.length ? "fail" : "pass",
    lastRun: new Date().toISOString(),
    found: openUi.length,
    ok: okApprox,
  };
  writeQueue(q);
  const policyCode = exitIfBlockingHighs(q, { bot: BOT, label: "smokerUi" });
  console.log(`smokerUi: ${openUi.length} open finding(s)`);
  process.exit(openUi.length || policyCode ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
