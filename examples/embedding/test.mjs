import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { launchTestBrowser } from "../../bots/browser-test-helpers.mjs";

const server = await createServer({
  configFile: fileURLToPath(new URL("./vite.config.ts", import.meta.url)),
  logLevel: "error",
  server: { host: "127.0.0.1", port: 0, strictPort: false },
});
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  const url = `http://127.0.0.1:${address.port}/`;
  browser = await launchTestBrowser();
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  const external = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
    console.error("Browser error:", error.message);
  });
  await page.route("**/*", (route) => {
    const target = new URL(route.request().url());
    if (target.protocol === "http:" && target.hostname !== "127.0.0.1") {
      external.push(target.href);
      return route.abort();
    }
    if (target.protocol === "https:") {
      external.push(target.href);
      return route.abort();
    }
    return route.continue();
  });

  const chart = page.locator(".chart .lena-chart");
  async function open(title) {
    await page.getByRole("navigation", { name: "Embedding examples" }).getByRole("link", { name: title, exact: true }).click();
    await page.getByRole("heading", { level: 2, name: title, exact: true }).waitFor();
    await chart.locator("canvas").first().waitFor();
  }

  await page.goto(url);
  await chart.locator("canvas").first().waitFor();
  await page.getByLabel("Chart style").selectOption("line");
  assert.equal(await page.getByLabel("Chart style").inputValue(), "line");
  await page.getByLabel("Chart style").selectOption("area");
  const box = await chart.boundingBox();
  assert.ok(box && box.width > 300 && box.height > 200, "chart has a usable size");
  await chart.locator(".time-axis-bar").waitFor();
  await chart.locator(".scale-dock").waitFor();

  await open("Controlled indicators");
  await chart.getByText("SMA", { exact: false }).first().waitFor();
  await page.getByRole("checkbox", { name: "RSI" }).check();
  await chart.getByText("RSI", { exact: false }).first().waitFor();
  await page.getByRole("checkbox", { name: "SMA", exact: true }).uncheck();
  await chart.getByText("SMA", { exact: false }).first().waitFor({ state: "hidden" });

  await open("Custom data feed");
  await page.getByText("Loaded 300 bars for ALPHA (1H).").waitFor();
  await page.getByLabel("Symbol").selectOption("BETA");
  await page.getByLabel("Interval").selectOption("1D");
  await page.getByText("Loaded 300 bars for BETA (1D).").waitFor();
  await page.getByLabel("Symbol").selectOption("EMPTY");
  await page.getByText("No bars available.").waitFor();
  assert.equal(await chart.count(), 0);
  await page.getByLabel("Symbol").selectOption("ERROR");
  await page.getByRole("alert").waitFor();
  assert.match(await page.getByRole("alert").innerText(), /could not load/);
  await page.getByLabel("Symbol").selectOption("ALPHA");
  await page.getByText("Loaded 300 bars for ALPHA (1D).").waitFor();

  await open("Controlled drawings");
  await page.getByText("1 drawing", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Clear drawings" }).click();
  await page.getByText("0 drawings", { exact: true }).waitFor();
  await page.getByLabel("Drawing tool").selectOption("horz");
  const drawingBox = await chart.boundingBox();
  await page.mouse.click(drawingBox.x + drawingBox.width * 0.45, drawingBox.y + drawingBox.height * 0.4);
  await page.getByText("1 drawing", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Clear drawings" }).click();
  await page.getByRole("button", { name: "Reset drawings" }).click();
  await page.getByText("1 drawing", { exact: true }).waitFor();

  await open("Chart only");
  const chartOnly = page.getByRole("checkbox", { name: "Chart only" });
  assert.equal(await chartOnly.isChecked(), true);
  assert.equal(await chart.locator(".time-axis-bar").count(), 0);
  assert.equal(await chart.locator(".scale-dock").count(), 0);
  await chart.locator("canvas").first().evaluate((canvas) => canvas.setAttribute("data-test-original", "true"));

  await chartOnly.uncheck();
  await chart.locator(".time-axis-bar").waitFor();
  await chart.locator(".scale-dock").waitFor();
  await chart.locator(".time-axis-bar").getByRole("button", { name: "All", exact: true }).click();
  assert.match(await chart.locator(".time-axis-bar").getByRole("button", { name: "All", exact: true }).getAttribute("class"), /active/);
  await chart.locator(".scale-gear").click();
  await chart.locator(".scale-menu").waitFor();

  await chartOnly.check();
  await chart.locator(".scale-dock").waitFor({ state: "detached" });
  assert.equal(await chart.locator(".time-axis-bar").count(), 0);
  assert.equal(await chart.locator(".scale-menu").count(), 0);
  assert.equal(await chart.locator('canvas[data-test-original="true"]').count(), 1, "toggling preserves the chart canvas");

  const onlyBox = await chart.boundingBox();
  await page.mouse.move(onlyBox.x + onlyBox.width / 2, onlyBox.y + onlyBox.height / 2);
  await page.mouse.wheel(0, -200);
  await page.mouse.down();
  await page.mouse.move(onlyBox.x + onlyBox.width / 2 + 60, onlyBox.y + onlyBox.height / 2);
  await page.mouse.up();

  await chartOnly.uncheck();
  await chart.locator(".scale-dock").waitFor();
  assert.equal(await chart.locator(".scale-menu").count(), 0);
  await chartOnly.check();

  await open("Basic chart");
  await chart.locator(".time-axis-bar").waitFor();
  await chart.locator(".scale-dock").waitFor();

  await open("Chart themes");
  await page.getByRole("checkbox", { name: "Light chart" }).check();
  await page.locator(".light-chart canvas").first().waitFor();
  await page.getByRole("checkbox", { name: "Light chart" }).uncheck();
  await page.locator(".dark-chart canvas").first().waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  for (const id of ["basic", "indicators", "feed", "drawings", "chart-only", "theme"]) {
    await page.goto(`${url}#${id}`);
    await chart.locator("canvas").first().waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, `${id} fits a mobile viewport`);
  }

  assert.deepEqual(errors, [], "no browser errors");
  assert.deepEqual(external, [], "examples make no external requests");
  console.log("Embedding examples browser test passed.");
} finally {
  if (browser) await browser.close();
  await server.close();
}
