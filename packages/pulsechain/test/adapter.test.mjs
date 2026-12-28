import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import {
  createDexCandleBarFeed,
  V2_SWAP_TOPIC,
  V3_SWAP_TOPIC,
} from "../src/index.ts";

const POOL = "0x1111111111111111111111111111111111111111";
const TOKEN0 = "0x2222222222222222222222222222222222222222";
const TOKEN1 = "0x3333333333333333333333333333333333333333";
const START = 1_700_000_000 - (1_700_000_000 % 3600);
const hex = (n) => `0x${n.toString(16)}`;
const word = (n) => BigInt.asUintN(256, BigInt(n)).toString(16).padStart(64, "0");

function swap(block, price, volume = 2, logIndex = 0) {
  return {
    address: POOL,
    blockNumber: hex(block),
    transactionIndex: "0x0",
    logIndex: hex(logIndex),
    topics: [V2_SWAP_TOPIC],
    data: `0x${word(BigInt(volume) * 10n ** 18n)}${word(0)}${word(0)}${word(BigInt(price * volume) * 10n ** 6n)}`,
  };
}

function mockRpc({ logs = [swap(0, 10), swap(1, 14), swap(2, 8), swap(3, 12)], chainId = 369, noBatch = false } = {}) {
  const calls = [];
  const requests = [];
  function handle(call) {
    calls.push(call);
    let result;
    switch (call.method) {
      case "eth_chainId":
        result = hex(chainId);
        break;
      case "eth_blockNumber":
        result = hex(3);
        break;
      case "eth_call": {
        const { to, data } = call.params[0];
        if (data === "0x0dfe1681") result = `0x${word(TOKEN0)}`;
        else if (data === "0xd21220a7") result = `0x${word(TOKEN1)}`;
        else if (data === "0x313ce567") result = `0x${word(to === TOKEN0 ? 18 : 6)}`;
        else throw new Error(`Unexpected call ${data}`);
        break;
      }
      case "eth_getLogs": {
        const filter = call.params[0];
        const from = Number(filter.fromBlock);
        const to = Number(filter.toBlock);
        result = logs.filter((log) => Number(log.blockNumber) >= from && Number(log.blockNumber) <= to);
        break;
      }
      case "eth_getBlockByNumber": {
        const n = Number(call.params[0]);
        result = { number: hex(n), timestamp: hex(START + n * 1800) };
        break;
      }
      default:
        throw new Error(`Unexpected method ${call.method}`);
    }
    return { jsonrpc: "2.0", id: call.id, result };
  }
  const fetch = async (url, init) => {
    requests.push({ url, init });
    const body = JSON.parse(init.body);
    if (Array.isArray(body)) {
      if (noBatch) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Batch unsupported" } });
      return Response.json(body.map(handle).reverse());
    }
    return Response.json(handle(body));
  };
  return { fetch, calls, requests };
}

const request = { symbol: "PLS", interval: "1H" };

test("RPC swaps become decimal-adjusted OHLCV candles and are cached", async () => {
  const mock = mockRpc({
    logs: [
      swap(1, 14),
      swap(0, 10),
      swap(1, 14),
      swap(2, 8),
      swap(3, 12),
      { ...swap(3, 99, 2, 1), removed: true },
    ],
  });
  const feed = createDexCandleBarFeed({
    rpcUrl: "http://127.0.0.1:8545",
    resolvePool: () => POOL,
    blockChunkSize: 2,
    fetch: mock.fetch,
  });
  assert.equal(mock.requests.length, 0);
  const bars = await feed(request);
  assert.deepEqual(bars, [
    { time: START, open: 10, high: 14, low: 10, close: 14, volume: 4 },
    { time: START + 3600, open: 8, high: 12, low: 8, close: 12, volume: 4 },
  ]);
  const ranges = mock.calls.filter((c) => c.method === "eth_getLogs").map((c) => [c.params[0].fromBlock, c.params[0].toBlock]);
  assert.deepEqual(ranges, [["0x0", "0x1"], ["0x2", "0x3"]]);
  assert.ok(mock.requests.every((r) => r.init.credentials === "omit"));
  bars[0].close = 999;
  const count = mock.requests.length;
  assert.equal((await feed(request))[0].close, 14);
  assert.equal(mock.requests.length, count);
  feed.clearCache();
  await feed(request);
  assert.ok(mock.requests.length > count);
});

test("RPC respects time ranges, reversed base tokens, and unsupported batches", async () => {
  const mock = mockRpc({ noBatch: true });
  const feed = createDexCandleBarFeed({
    rpcUrl: "http://localhost:8545",
    pools: { PLS: { address: POOL, baseToken: 1 } },
    fetch: mock.fetch,
  });
  const bars = await feed({ ...request, from: START + 3600, to: START + 5400 });
  assert.equal(bars.length, 1);
  assert.equal(bars[0].time, START + 3600);
  assert.equal(bars[0].open, 1 / 8);
  assert.equal(bars[0].close, 1 / 12);
  assert.equal(bars[0].volume, 16 + 24);
  assert.deepEqual(await feed({ ...request, from: START + 10, to: START }), []);
});

test("V3 signed swaps are decoded", async () => {
  const log = {
    ...swap(0, 10),
    topics: [V3_SWAP_TOPIC],
    data: `0x${word(-2n * 10n ** 18n)}${word(30n * 10n ** 6n)}${word(1)}${word(1)}${word(0)}`,
  };
  const mock = mockRpc({ logs: [log] });
  const feed = createDexCandleBarFeed({
    rpcUrl: "http://localhost:8545",
    pools: { PLS: { address: POOL, protocol: "v3", decimals0: 18, decimals1: 6 } },
    fetch: mock.fetch,
  });
  assert.deepEqual(await feed(request), [
    { time: START, open: 15, high: 15, low: 15, close: 15, volume: 2 },
  ]);
  assert.equal(mock.calls.filter((c) => c.method === "eth_call").length, 0);
});

test("RPC rejects wrong chains, unknown pools, invalid intervals, and oversized ranges", async () => {
  const wrong = mockRpc({ chainId: 1 });
  await assert.rejects(
    createDexCandleBarFeed({ rpcUrl: "http://localhost", resolvePool: () => POOL, fetch: wrong.fetch })(request),
    /expected chain 369/,
  );
  const mock = mockRpc();
  const feed = createDexCandleBarFeed({ rpcUrl: "http://localhost", pools: { PLS: POOL }, fetch: mock.fetch, maxBlocks: 2 });
  await assert.rejects(feed({ ...request, symbol: "UNKNOWN" }), /no pool/);
  await assert.rejects(feed({ ...request, interval: "bad" }), /unsupported interval/);
  await assert.rejects(feed(request), /maxBlocks/);
  assert.throws(() => createDexCandleBarFeed({}), /exactly one/);
  assert.throws(() => createDexCandleBarFeed({ rpcUrl: "ftp://localhost" }), /HTTP or HTTPS/);
  assert.throws(() => createDexCandleBarFeed({ rpcUrl: "http://localhost", httpUrl: "http://localhost" }), /exactly one/);
});

test("HTTP service works over a local server without credentials", async () => {
  const seen = [];
  const server = createServer((req, res) => {
    seen.push({ url: req.url, headers: req.headers });
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({
      bars: [
        { time: START + 3600, open: 2, high: 3, low: 1, close: 2, volume: 5 },
        { time: START, open: 1, high: 2, low: 1, close: 2 },
      ],
    }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const port = server.address().port;
    const feed = createDexCandleBarFeed({
      httpUrl: `http://127.0.0.1:${port}/dex`,
      httpPath: "/candles",
      pools: { PLS: POOL },
    });
    const bars = await feed({ ...request, from: START, to: START });
    assert.deepEqual(bars, [{ time: START, open: 1, high: 2, low: 1, close: 2, volume: 0 }]);
    const url = new URL(seen[0].url, "http://localhost");
    assert.equal(url.pathname, "/dex/candles");
    assert.equal(url.searchParams.get("pool"), POOL);
    assert.equal(url.searchParams.get("symbol"), "PLS");
    assert.equal(url.searchParams.get("interval"), "1H");
    assert.equal(seen[0].headers.authorization, undefined);
    assert.equal(seen[0].headers.cookie, undefined);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("HTTP retries transient failures and rejects malformed candles", async () => {
  let count = 0;
  const feed = createDexCandleBarFeed({
    httpUrl: "http://localhost",
    retryDelayMs: 0,
    fetch: async () => {
      count++;
      if (count === 1) return new Response(null, { status: 429 });
      if (count === 2) return new Response(null, { status: 503 });
      return Response.json([]);
    },
  });
  assert.deepEqual(await feed(request), []);
  assert.equal(count, 3);

  const bad = createDexCandleBarFeed({
    httpUrl: "http://localhost",
    fetch: async () => Response.json([{ time: START, open: 2, high: 1, low: 1, close: 2 }]),
  });
  await assert.rejects(bad(request), /OHLCV bounds/);

  const failed = createDexCandleBarFeed({
    httpUrl: "http://localhost",
    retries: 0,
    fetch: async () => new Response(null, { status: 503 }),
  });
  await assert.rejects(failed(request), /HTTP 503/);
});

test("cancellation and timeouts stop requests and release the queue", async () => {
  let count = 0;
  const feed = createDexCandleBarFeed({
    httpUrl: "http://localhost",
    timeoutMs: 30,
    cacheTtlMs: 0,
    fetch: async () => {
      count++;
      if (count <= 2) return new Promise(() => {});
      return Response.json([]);
    },
  });
  const controller = new AbortController();
  const first = feed({ ...request, signal: controller.signal });
  const queuedController = new AbortController();
  const queued = feed({ ...request, signal: queuedController.signal });
  queuedController.abort(new Error("queued cancellation"));
  await assert.rejects(queued, /queued cancellation/);
  controller.abort(new Error("cancelled"));
  await assert.rejects(first, /cancelled/);
  await assert.rejects(feed(request), /timed out/);
  assert.deepEqual(await feed(request), []);
  assert.equal(count, 3);
});

test("requests for the same symbol and interval run sequentially", async () => {
  let active = 0;
  let maximum = 0;
  const feed = createDexCandleBarFeed({
    httpUrl: "http://localhost",
    cacheTtlMs: 0,
    fetch: async () => {
      active++;
      maximum = Math.max(maximum, active);
      await new Promise((resolve) => setTimeout(resolve, 10));
      active--;
      return Response.json([]);
    },
  });
  await Promise.all([feed(request), feed(request), feed(request)]);
  assert.equal(maximum, 1);
});
