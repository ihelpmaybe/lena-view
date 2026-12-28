import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createServer } from "vite";
import { createDexCandleBarFeed } from "../src/index.ts";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const bars = [{ time: 1700002800, open: 1, high: 3, low: 1, close: 2, volume: 4 }];

test("core Pulse feed lazily connects to the optional adapter", async () => {
  const originalFetch = globalThis.fetch;
  let globalRequests = 0;
  globalThis.fetch = async () => {
    globalRequests++;
    throw new Error("Unexpected network request");
  };
  const server = await createServer({
    root,
    configFile: fileURLToPath(new URL("../../../vite.config.ts", import.meta.url)),
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  try {
    const { createPulseBarFeed } = await server.ssrLoadModule("/src/feeds/pulse.ts");
    const request = { symbol: "PLS", interval: "1H" };
    assert.deepEqual(await createPulseBarFeed()(request), []);
    assert.deepEqual(await createPulseBarFeed({ rpcUrl: "  " })(request), []);
    assert.equal(globalRequests, 0);

    let requests = 0;
    const fetch = async (url) => {
      requests++;
      const parsed = new URL(String(url));
      assert.equal(parsed.pathname, "/api/bars");
      assert.equal(parsed.searchParams.get("symbol"), "PLS");
      return Response.json({ bars });
    };
    const feed = createPulseBarFeed({ httpUrl: "http://127.0.0.1:9999", fetch });
    assert.equal(requests, 0, "creating a configured feed does not fetch");
    assert.deepEqual(await feed(request), bars);
    assert.equal(requests, 1);

    const methods = [];
    const rpcFeed = createPulseBarFeed({
      rpcUrl: "http://127.0.0.1:8545",
      resolvePool: () => ({
        address: "0x1111111111111111111111111111111111111111",
        decimals0: 18,
        decimals1: 18,
      }),
      fetch: async (_url, init) => {
        const call = JSON.parse(init.body);
        methods.push(call.method);
        const result = call.method === "eth_chainId" ? "0x171" : call.method === "eth_blockNumber" ? "0x0" : [];
        return Response.json({ jsonrpc: "2.0", id: call.id, result });
      },
    });
    assert.deepEqual(await rpcFeed(request), []);
    assert.deepEqual(methods, ["eth_chainId", "eth_blockNumber", "eth_getLogs"]);

    let injected = 0;
    const direct = createPulseBarFeed({
      httpUrl: "http://127.0.0.1:9999",
      fetch,
      adapter: (options) => {
        injected++;
        return createDexCandleBarFeed(options);
      },
    });
    assert.equal(injected, 0);
    assert.deepEqual(await direct(request), bars);
    assert.equal(injected, 1);

    const controller = new AbortController();
    controller.abort(new Error("cancelled"));
    await assert.rejects(feed({ ...request, signal: controller.signal }), /cancelled/);

    const invalid = createPulseBarFeed({
      httpUrl: "http://localhost",
      rpcUrl: "http://localhost",
      fetch,
    });
    await assert.rejects(invalid(request), /exactly one/);
    await assert.rejects(invalid(request), /exactly one/);

    const { defaultBarFeed } = await server.ssrLoadModule("/src/feeds/defaultFeed.ts");
    assert.ok((await defaultBarFeed({ symbol: "BTCUSD", interval: "1H" })).length > 0);
    assert.equal(globalRequests, 0);
  } finally {
    globalThis.fetch = originalFetch;
    await server.close();
  }
});

test("missing optional package gives an actionable error only when requested", () => {
  const script = `
    import assert from "node:assert/strict";
    import { createServer } from "vite";
    const server = await createServer({
      configFile: false,
      logLevel: "error",
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "custom",
    });
    try {
      const { createPulseBarFeed } = await server.ssrLoadModule("/src/feeds/pulse.ts");
      const request = { symbol: "PLS", interval: "1H" };
      assert.deepEqual(await createPulseBarFeed()(request), []);
      await assert.rejects(
        createPulseBarFeed({ rpcUrl: "http://localhost:8545" })(request),
        /requires the optional lena-view-pulsechain package/
      );
    } finally {
      await server.close();
    }
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: root,
    encoding: "utf8",
    timeout: 30000,
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
