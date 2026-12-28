import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const store = new Map();
let failWrites = false;
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => {
    if (failWrites) throw new Error("Quota exceeded");
    store.set(key, String(value));
  },
  removeItem: (key) => {
    if (failWrites) throw new Error("Quota exceeded");
    store.delete(key);
  },
  clear: () => store.clear(),
};

const server = await createServer({
  root: fileURLToPath(new URL("..", import.meta.url)),
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: "error",
});

let failed = 0;
async function test(name, fn) {
  store.clear();
  failWrites = false;
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed++;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}

const bar = (i, close, volume = 100) => ({
  time: 1_700_000_000 + i * 60,
  open: close,
  high: close + 1,
  low: close - 1,
  close,
  volume,
});

try {
  const load = (path) => server.ssrLoadModule(path);
  const packs = await load("/src/lib/indicatorPacks.ts");
  const conditions = await load("/src/lib/priceCrossConditions.ts");
  const rules = await load("/src/lib/alertRules.ts");
  const alerts = await load("/src/lib/alerts.ts");
  const layouts = await load("/src/lib/namedLayouts.ts");
  const vp = await load("/src/lib/volumeProfile.ts");
  const metadata = await load("/src/lib/symbolMetadata.ts");
  const movers = await load("/src/lib/localMarketMovers.ts");
  const intervals = await load("/src/lib/customInterval.ts");
  const content = await load("/src/lib/localPanelContent.ts");
  const markets = await load("/src/data/markets.ts");

  await test("35 saves, restores, updates, and deletes indicator packs", () => {
    const saved = packs.saveIndicatorPackFromActive(
      [
        { id: "a", name: "RSI", pane: "separate", period: 9, source: "high", visible: true },
        { id: "b", name: "MACD", pane: "separate", visible: false },
      ],
      "Morning",
    );
    assert.ok(saved);
    assert.deepEqual(packs.listSavedIndicatorPacks()[0].names, ["RSI"]);
    const restored = packs.restoreIndicatorPack(packs.listSavedIndicatorPacks()[0]);
    assert.equal(restored.length, 1);
    assert.equal(restored[0].period, 9);
    assert.equal(restored[0].source, "high");
    assert.notEqual(restored[0].id, "a");

    packs.saveIndicatorPackFromActive(
      [{ id: "c", name: "ATR", pane: "separate", period: 10 }],
      "morning",
    );
    assert.equal(packs.listSavedIndicatorPacks().length, 1);
    assert.deepEqual(packs.listSavedIndicatorPacks()[0].names, ["ATR"]);
    assert.equal(packs.saveIndicatorPackFromActive([], "Empty"), null);

    failWrites = true;
    assert.equal(
      packs.saveIndicatorPackFromActive([{ id: "d", name: "RSI", pane: "separate" }], "Fail"),
      null,
    );
    failWrites = false;

    assert.equal(packs.removeSavedIndicatorPack(saved.id), true);
    assert.equal(packs.listSavedIndicatorPacks().length, 0);
    const legacy = packs.restoreIndicatorPack({
      id: "legacy", label: "Legacy", blurb: "", names: ["RSI"], savedAt: "",
    });
    assert.equal(legacy[0].name, "RSI");
    assert.equal(legacy[0].period, 14);
  });

  await test("36 evaluates and persists price-cross condition groups", () => {
    const bars = [bar(0, 98), bar(1, 100), bar(2, 103)];
    const above = { source: "close", direction: "above", target: "price", level: 101 };
    const below = { source: "close", direction: "below", target: "price", level: 101 };
    const all = { type: "price_cross_group", match: "all", conditions: [above, below] };
    const any = { ...all, match: "any" };
    const ctx = { symbol: "BTCUSD", bars };
    assert.equal(rules.evaluateAlertRule(all, ctx), false);
    assert.equal(rules.evaluateAlertRule(any, ctx), true);
    assert.equal(conditions.evaluatePriceCrossCondition({ ...below, direction: "either" }, bars), true);
    assert.equal(
      conditions.evaluatePriceCrossCondition(
        { source: "close", direction: "above", target: "previous_high", level: 0 },
        [bar(0, 100), bar(1, 100), bar(2, 103)],
      ),
      true,
    );
    assert.equal(
      conditions.evaluatePriceCrossCondition(
        { source: "close", direction: "below", target: "previous_low", level: 0 },
        [bar(0, 100), bar(1, 100), bar(2, 90)],
      ),
      true,
    );
    assert.equal(conditions.evaluatePriceCrossGroup(any, [bar(0, 100)]), false);
    assert.equal(conditions.sanitizePriceCrossGroup({ ...any, conditions: [] }), undefined);
    assert.equal(
      conditions.sanitizePriceCrossGroup({ ...any, conditions: [{ ...above, level: -1 }] }),
      undefined,
    );
    const alert = {
      id: "custom",
      symbol: "SOLUSD",
      kind: "price_cross",
      title: "Breakout",
      status: "watching",
      enabled: true,
      line: conditions.describePriceCrossGroup(any),
      details: "Test",
      rule: any,
    };
    alerts.saveDeskAlerts([alert]);
    assert.deepEqual(alerts.loadDeskAlerts()[0].rule, any);
    assert.equal(
      rules.evaluateAlertRule({ type: "price_cross_above", level: 101 }, ctx),
      true,
    );
  });

  await test("37 saves, updates, loads, and deletes named layouts", () => {
    const input = {
      name: "Swing",
      layoutName: "Swing",
      chartLayout: "dual",
      symbol: "ETHUSD",
      interval: "90s",
      chartStyle: "line",
      compare: ["BTCUSD"],
      indicators: [
        { name: "RSI", pane: "separate", period: 7, visible: false, source: "open" },
      ],
      panes: ["BTCUSD", "SOLUSD", "AAPL"],
      scales: { logScale: false, autoScale: true, pctScale: true, invertScale: false },
      mtfOverlay: true,
    };
    const saved = layouts.saveNamedLayout(input);
    const loaded = layouts.getNamedLayout(saved.id);
    assert.equal(loaded.symbol, "ETHUSD");
    assert.equal(loaded.interval, "90s");
    assert.deepEqual(loaded.panes, input.panes);
    assert.deepEqual(loaded.scales, input.scales);
    assert.equal(loaded.indicators[0].visible, false);
    assert.equal(loaded.indicators[0].source, "open");
    assert.equal(loaded.mtfOverlay, true);

    const updated = layouts.saveNamedLayout({ ...input, name: "swing", symbol: "AAPL" });
    assert.equal(layouts.listNamedLayouts().length, 1);
    assert.equal(layouts.listNamedLayouts()[0].symbol, "AAPL");

    failWrites = true;
    assert.throws(() => layouts.saveNamedLayout(input), /local storage/);
    failWrites = false;
    assert.equal(layouts.removeNamedLayout(updated.id), true);
    assert.deepEqual(layouts.listNamedLayouts(), []);
  });

  await test("38 computes volume profile from the visible range", () => {
    const bars = Array.from({ length: 10 }, (_, i) => bar(i, 100 + i * 10, (i + 1) * 10));
    const visible = vp.barsInVisibleLogicalRange(bars, { from: 3, to: 5 });
    assert.deepEqual(visible, bars.slice(3, 6));
    const bins = vp.visibleRangeVolumeProfileBins(bars, { from: 3, to: 5 });
    assert.equal(bins.reduce((sum, b) => sum + b.volume, 0), 40 + 50 + 60);
    assert.equal(bins[0].priceLow, 129);
    assert.equal(bins.at(-1).priceHigh, 151);
    const moved = vp.visibleRangeVolumeProfileBins(bars, { from: 7, to: 9 });
    assert.equal(moved.reduce((sum, b) => sum + b.volume, 0), 80 + 90 + 100);
    assert.deepEqual(vp.barsInVisibleLogicalRange(bars, { from: 20, to: 30 }), []);
    assert.deepEqual(vp.barsInVisibleLogicalRange(bars, { from: -8, to: -2 }), []);
    assert.deepEqual(vp.visibleRangeVolumeProfileBins(bars, null), []);
    assert.equal(vp.barsInVisibleLogicalRange(bars, { from: -3, to: 20 }).length, 10);
  });

  await test("40 provides and stores symbol metadata", () => {
    const btc = markets.WATCHLIST.find((w) => w.symbol === "BTCUSD");
    const meta = metadata.symbolMetadata(btc);
    assert.equal(meta.assetType, "Cryptocurrency");
    assert.equal(meta.baseAsset, "BTC");
    assert.equal(meta.quoteCurrency, "USD");
    const spy = metadata.symbolMetadata(markets.WATCHLIST.find((w) => w.symbol === "SPY"));
    assert.equal(spy.assetType, "Exchange-traded fund");
    assert.equal(spy.timezone, "America/New_York");
    const custom = metadata.symbolMetadata({
      symbol: "CUSTOM", name: "Custom", exchange: "—", last: 1, changePct: 0,
    });
    assert.equal(custom.assetType, "—");
    metadata.saveSymbolMetadataOverrides("CUSTOM", { assetType: "Fund", description: " Local fund " });
    assert.deepEqual(metadata.loadSymbolMetadataOverrides("CUSTOM"), {
      assetType: "Fund", description: "Local fund",
    });
    assert.deepEqual(metadata.loadSymbolMetadataOverrides("BTCUSD"), {});
    metadata.saveSymbolMetadataOverrides("CUSTOM", {});
    assert.deepEqual(metadata.loadSymbolMetadataOverrides("CUSTOM"), {});
    const summary = metadata.summarizeSymbolBars([bar(0, 10, 5), bar(1, 20, 15)]);
    assert.equal(summary.count, 2);
    assert.equal(summary.high, 21);
    assert.equal(summary.low, 9);
    assert.equal(summary.volume, 20);
    assert.equal(metadata.summarizeSymbolBars([]), null);
  });

  await test("41 calculates, filters, and ranks local market movers", () => {
    const item = (symbol, exchange = "CRYPTO") => ({
      symbol, name: symbol, exchange, last: 100, changePct: 0,
    });
    const a = movers.moverFromBars(item("AAA"), [bar(0, 100), bar(1, 105), bar(2, 110, 300)], 2);
    const b = movers.moverFromBars(item("BBB", "NASDAQ"), [bar(0, 100), bar(1, 95), bar(2, 80, 50)], 2);
    const c = movers.moverFromBars(item("CCC"), [bar(0, 100), bar(1, 100), bar(2, 100)], 2);
    assert.ok(Math.abs(a.changePct - 10) < 1e-9);
    assert.equal(a.volume, 400);
    assert.equal(a.relativeVolume, 2);
    assert.equal(movers.moverFromBars(item("EMPTY"), [], 1), null);
    const rows = [a, b, c];
    const symbols = (list) => list.map((r) => r.symbol);
    assert.deepEqual(symbols(movers.rankMarketMovers(rows, "active")), ["BBB", "AAA", "CCC"]);
    assert.deepEqual(symbols(movers.rankMarketMovers(rows, "gainers")), ["AAA"]);
    assert.deepEqual(symbols(movers.rankMarketMovers(rows, "losers")), ["BBB"]);
    assert.equal(movers.rankMarketMovers(rows, "volume")[0].symbol, "AAA");
    assert.deepEqual(symbols(movers.rankMarketMovers(rows, "active", "CRYPTO", 5)), ["AAA"]);
  });

  await test("42 validates and remembers custom minute and second intervals", () => {
    assert.equal(intervals.customIntervalFromParts("2", "30"), "150s");
    assert.equal(intervals.customIntervalFromParts("7", ""), "7m");
    assert.equal(intervals.customIntervalFromParts("", "10"), "10s");
    assert.equal(intervals.customIntervalFromParts("0", "0"), null);
    assert.equal(intervals.customIntervalFromParts("1", "60"), null);
    assert.equal(intervals.customIntervalFromParts("-1", "0"), null);
    assert.equal(intervals.customIntervalFromParts("1.5", "0"), null);
    assert.equal(intervals.customIntervalFromParts("10081", "0"), null);
    assert.equal(intervals.storeCustomIntervals(["150s", "7m"]), true);
    assert.deepEqual(intervals.loadCustomIntervals(), ["150s", "7m"]);
    store.set("lena-view.custom-intervals.v1", JSON.stringify(["bad", "0s", 4, "10s", "10s"]));
    assert.deepEqual(intervals.loadCustomIntervals(), ["10s"]);
  });

  await test("51 imports, validates, and stores local news", () => {
    assert.deepEqual(content.loadLocalCollection(content.LOCAL_CONTENT_KEYS.news, content.parseLocalNews), []);
    const rows = content.parseNewsFile(
      JSON.stringify([{ title: "Local headline", date: "2026-01-05T10:00:00Z", symbol: "btcusd" }]),
      "My source",
    );
    assert.equal(rows[0].source, "My source");
    assert.equal(rows[0].symbol, "BTCUSD");
    content.saveLocalCollection(content.LOCAL_CONTENT_KEYS.news, rows);
    assert.deepEqual(
      content.loadLocalCollection(content.LOCAL_CONTENT_KEYS.news, content.parseLocalNews),
      rows,
    );
    assert.throws(() => content.parseNewsFile(JSON.stringify([
      { title: "Bad", date: "2026-01-05", url: "javascript:alert(1)" },
    ])), /http/);
    assert.throws(() => content.parseNewsFile("[invalid"), /invalid JSON/);
    const merged = content.mergeLocalCollection(rows, rows, false);
    assert.equal(merged.length, 2);
    assert.notEqual(merged[0].id, merged[1].id);
    assert.deepEqual(content.mergeLocalCollection(merged, rows, true), rows);
  });

  await test("52 stores and validates local calendar events", () => {
    const event = content.parseLocalCalendarEvent({
      title: "Earnings", date: "2026-02-01T12:00:00Z", impact: "high", forecast: "2.1",
    });
    content.saveLocalCollection(content.LOCAL_CONTENT_KEYS.calendar, [event]);
    assert.deepEqual(
      content.loadLocalCollection(content.LOCAL_CONTENT_KEYS.calendar, content.parseLocalCalendarEvent),
      [event],
    );
    assert.throws(() => content.parseLocalCalendarEvent({ ...event, impact: "extreme" }));
    assert.throws(() => content.parseLocalCalendarEvent({ ...event, date: "invalid" }));
    assert.equal(
      content.fromLocalDateTimeInput(content.toLocalDateTimeInput(event.date)),
      event.date,
    );
    content.saveLocalCollection(content.LOCAL_CONTENT_KEYS.calendar, []);
    assert.deepEqual(
      content.loadLocalCollection(content.LOCAL_CONTENT_KEYS.calendar, content.parseLocalCalendarEvent),
      [],
    );
  });

  await test("53 stores user ideas and reports storage failures", () => {
    const idea = content.parseLocalIdea({
      title: "Range breakout",
      symbol: "ethusd",
      interval: "1H",
      direction: "Long",
      body: "Wait for confirmation.",
      createdAt: "2026-02-01T12:00:00Z",
    });
    content.saveLocalCollection(content.LOCAL_CONTENT_KEYS.ideas, [idea]);
    assert.equal(
      content.loadLocalCollection(content.LOCAL_CONTENT_KEYS.ideas, content.parseLocalIdea)[0].symbol,
      "ETHUSD",
    );
    assert.throws(() => content.parseLocalIdea({ ...idea, body: " " }));
    failWrites = true;
    assert.throws(
      () => content.saveLocalCollection(content.LOCAL_CONTENT_KEYS.ideas, []),
      /local storage/,
    );
    failWrites = false;
    assert.equal(
      content.loadLocalCollection(content.LOCAL_CONTENT_KEYS.ideas, content.parseLocalIdea).length,
      1,
    );
  });

  await test("99 returns only alerts belonging to the selected symbol", () => {
    const seeded = alerts.defaultDeskAlerts();
    assert.deepEqual(alerts.alertsForSymbol(seeded, "SOLUSD"), []);
    assert.ok(alerts.alertsForSymbol(seeded, "BTCUSD").length > 0);
    assert.ok(alerts.alertsForSymbol(seeded, "BTCUSD").every((a) => a.symbol === "BTCUSD"));
    assert.ok(alerts.alertsForSymbol(seeded, "ETHUSD").every((a) => a.symbol === "ETHUSD"));
  });
} finally {
  await server.close();
}

if (failed) process.exitCode = 1;
