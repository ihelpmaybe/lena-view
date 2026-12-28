/** Optional PulseChain / DEX candle adapter. No credentials or runtime dependencies required. */

export const PULSECHAIN_CHAIN_ID = 369;
export const V2_SWAP_TOPIC = "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822";
export const V3_SWAP_TOPIC = "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67";

export type DexBar = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type DexBarRequest = {
  symbol: string;
  interval: string;
  /** Inclusive Unix seconds. */
  from?: number;
  /** Inclusive Unix seconds. */
  to?: number;
  signal?: AbortSignal;
};

export type DexBarFeed = (request: DexBarRequest) => Promise<DexBar[]>;

export type DexPool = {
  address: string;
  /** Base token in the pair. Price is expressed as quote tokens per base token. Default: 0. */
  baseToken?: 0 | 1;
  /** Swap event format. PulseX V2 uses "v2" (default). */
  protocol?: "v2" | "v3";
  decimals0?: number;
  decimals1?: number;
};

export type DexCandleOptions = {
  /** Ethereum-compatible JSON-RPC endpoint. */
  rpcUrl?: string;
  /** Base URL of an HTTP candle service. Mutually exclusive with rpcUrl. */
  httpUrl?: string;
  /** HTTP candle path appended to httpUrl. Default: /api/bars. */
  httpPath?: string;
  /** Map a chart symbol to a DEX pair/pool. */
  resolvePool?: (symbol: string) => string | DexPool | undefined;
  /** Symbol-to-pool mapping, used when resolvePool is absent. */
  pools?: Record<string, string | DexPool>;
  fetch?: typeof fetch;
  /** Expected chain ID. Default: PulseChain (369). */
  chainId?: number;
  /** Recent blocks scanned when no start time is given. Default: 2000. */
  lookbackBlocks?: number;
  /** Maximum blocks per eth_getLogs call. Default: 500. */
  blockChunkSize?: number;
  /** Maximum blocks scanned by one request. Default: 20000. */
  maxBlocks?: number;
  /** JSON-RPC batch size. Set to 1 to disable batching. Default: 20. */
  batchSize?: number;
  /** Per-HTTP-request timeout. Default: 15000 ms. */
  timeoutMs?: number;
  /** Retries for HTTP 429 and 503. Default: 2. */
  retries?: number;
  /** Initial retry delay. Default: 250 ms. */
  retryDelayMs?: number;
  /** Result cache lifetime. Default: 15000 ms; 0 disables caching. */
  cacheTtlMs?: number;
};

type Obj = Record<string, unknown>;
type RpcCall = { method: string; params: unknown[] };
type BlockInfo = { number: number; timestamp: number };
type PoolInfo = {
  address: string;
  baseToken: 0 | 1;
  protocol: "v2" | "v3";
  decimals0: number;
  decimals1: number;
};

function object(value: unknown, label: string): Obj {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`DEX adapter: invalid ${label}`);
  }
  return value as Obj;
}

function integer(value: number, label: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`DEX adapter: ${label} must be an integer between ${min} and ${max}`);
  }
  return value;
}

function hex(n: number): string {
  return `0x${n.toString(16)}`;
}

function quantity(value: unknown, label: string): number {
  if (typeof value !== "string" || !/^0x[0-9a-f]+$/i.test(value)) {
    throw new Error(`DEX adapter: invalid ${label}`);
  }
  const n = Number(BigInt(value));
  if (!Number.isSafeInteger(n)) throw new Error(`DEX adapter: ${label} is out of range`);
  return n;
}

function address(value: unknown): string {
  if (typeof value !== "string" || !/^0x[0-9a-f]{40}$/i.test(value)) {
    throw new Error(`DEX adapter: invalid pool or token address`);
  }
  return value.toLowerCase();
}

function endpoint(value: string): string {
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("DEX adapter: endpoint must be an HTTP or HTTPS URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("DEX adapter: endpoint must be an HTTP or HTTPS URL");
  }
  return url;
}

export function dexIntervalSeconds(interval: string): number {
  const match = /^(\d+)([smhHdDwWM])$/.exec(interval.trim());
  if (!match) throw new Error(`DEX adapter: unsupported interval "${interval}"`);
  const units: Record<string, number> = {
    s: 1, m: 60, h: 3600, H: 3600, d: 86400, D: 86400,
    w: 604800, W: 604800, M: 2592000,
  };
  return integer(Number(match[1]) * units[match[2]], "interval", 1);
}

function abortError(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
}

function checkAbort(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError(signal);
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    void promise.catch(() => {});
    return Promise.reject(abortError(signal));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortError(signal));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  checkAbort(signal);
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError(signal!));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function boundedSet<K, V>(map: Map<K, V>, key: K, value: V, limit: number): void {
  map.delete(key);
  map.set(key, value);
  while (map.size > limit) {
    const first = map.keys().next().value as K;
    map.delete(first);
  }
}

function clone(bars: DexBar[]): DexBar[] {
  return bars.map((bar) => ({ ...bar }));
}

function filterBars(bars: DexBar[], request: DexBarRequest): DexBar[] {
  return bars.filter((bar) =>
    (request.from === undefined || bar.time >= request.from) &&
    (request.to === undefined || bar.time <= request.to),
  );
}

function parseHttpBars(body: unknown): DexBar[] {
  const rows = Array.isArray(body) ? body : object(body, "HTTP candle response").bars;
  if (!Array.isArray(rows)) throw new Error("DEX adapter: expected Bar[] or { bars: Bar[] }");
  const byTime = new Map<number, DexBar>();
  for (const row of rows) {
    const r = object(row, "HTTP candle");
    const volume = r.volume === undefined ? 0 : r.volume;
    const values = [r.time, r.open, r.high, r.low, r.close, volume];
    if (!values.every((v) => typeof v === "number" && Number.isFinite(v))) {
      throw new Error("DEX adapter: HTTP candle contains invalid OHLCV values");
    }
    const bar: DexBar = {
      time: r.time as number,
      open: r.open as number,
      high: r.high as number,
      low: r.low as number,
      close: r.close as number,
      volume: volume as number,
    };
    if (
      bar.volume < 0 ||
      bar.high < bar.low ||
      bar.high < Math.max(bar.open, bar.close) ||
      bar.low > Math.min(bar.open, bar.close)
    ) {
      throw new Error("DEX adapter: HTTP candle violates OHLCV bounds");
    }
    if (byTime.has(bar.time)) throw new Error("DEX adapter: duplicate HTTP candle timestamp");
    byTime.set(bar.time, bar);
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

function words(data: unknown, minimum: number): bigint[] {
  if (typeof data !== "string" || !/^0x(?:[0-9a-f]{64})+$/i.test(data)) {
    throw new Error("DEX adapter: invalid ABI data");
  }
  const result: bigint[] = [];
  for (let i = 2; i < data.length; i += 64) {
    result.push(BigInt(`0x${data.slice(i, i + 64)}`));
  }
  if (result.length < minimum) throw new Error("DEX adapter: incomplete ABI data");
  return result;
}

function abs(n: bigint): bigint {
  return n < 0n ? -n : n;
}

function signed(n: bigint): bigint {
  return n >= 1n << 255n ? n - (1n << 256n) : n;
}

/** Create a lazy candle feed. Creating the feed performs no network requests. */
export function createDexCandleBarFeed(options: DexCandleOptions): DexBarFeed & { clearCache(): void } {
  const hasRpc = options.rpcUrl !== undefined && options.rpcUrl.trim() !== "";
  const hasHttp = options.httpUrl !== undefined && options.httpUrl.trim() !== "";
  if (hasRpc === hasHttp) {
    throw new Error("DEX adapter: configure exactly one of rpcUrl or httpUrl");
  }
  const url = endpoint(hasRpc ? options.rpcUrl! : options.httpUrl!);
  const chainId = integer(options.chainId ?? PULSECHAIN_CHAIN_ID, "chainId", 1);
  const lookback = integer(options.lookbackBlocks ?? 2000, "lookbackBlocks", 1);
  const chunkSize = integer(options.blockChunkSize ?? 500, "blockChunkSize", 1);
  const maxBlocks = integer(options.maxBlocks ?? 20000, "maxBlocks", 1);
  let batchSize = integer(options.batchSize ?? 20, "batchSize", 1, 100);
  const timeoutMs = integer(options.timeoutMs ?? 15000, "timeoutMs", 1, 2147483647);
  const retries = integer(options.retries ?? 2, "retries", 0, 10);
  const retryDelayMs = integer(options.retryDelayMs ?? 250, "retryDelayMs", 0, 30000);
  const cacheTtlMs = integer(options.cacheTtlMs ?? 15000, "cacheTtlMs", 0);
  const pools = { ...options.pools };

  const cache = new Map<string, { expires: number; bars: DexBar[] }>();
  const blocks = new Map<number, BlockInfo>();
  const metadata = new Map<string, PoolInfo>();
  const queues = new Map<string, Promise<void>>();
  let verifiedChain = false;
  let nextId = 1;
  let generation = 0;

  async function requestJson(target: string, init: RequestInit, signal?: AbortSignal): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      checkAbort(signal);
      const controller = new AbortController();
      const onAbort = () => controller.abort(abortError(signal!));
      signal?.addEventListener("abort", onAbort, { once: true });
      const timer = setTimeout(
        () => controller.abort(new Error(`DEX adapter: request timed out after ${timeoutMs} ms`)),
        timeoutMs,
      );
      let retryAfter: string | null = null;
      try {
        const result = await abortable((async () => {
          const fetcher = options.fetch ?? globalThis.fetch;
          const response = await fetcher(target, {
            ...init,
            credentials: "omit",
            signal: controller.signal,
          });
          if (response.status === 429 || response.status === 503) {
            retryAfter = response.headers.get("retry-after");
            void response.body?.cancel().catch(() => {});
            return { retry: true as const, status: response.status };
          }
          if (!response.ok) {
            const error = new Error(`DEX adapter: HTTP ${response.status}`) as Error & { status?: number };
            error.status = response.status;
            throw error;
          }
          if (response.status === 204 || response.status === 205) {
            return { retry: false as const, body: [] as unknown };
          }
          try {
            return { retry: false as const, body: (await response.json()) as unknown };
          } catch (error) {
            if (controller.signal.aborted) throw abortError(controller.signal);
            throw new Error("DEX adapter: invalid JSON response", { cause: error });
          }
        })(), controller.signal);
        if (!result.retry) return result.body;
        if (attempt >= retries) throw new Error(`DEX adapter: HTTP ${result.status}`);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
      let wait = Math.min(30000, retryDelayMs * 2 ** attempt);
      const retryHeader = retryAfter as string | null;
      if (retryHeader !== null) {
        const seconds = Number(retryHeader);
        const parsed = retryHeader.trim() !== "" && Number.isFinite(seconds)
          ? seconds * 1000
          : Date.parse(retryHeader) - Date.now();
        if (Number.isFinite(parsed)) wait = Math.min(30000, Math.max(wait, parsed));
      }
      await delay(wait, signal);
    }
  }

  function decodeRpc(value: unknown, id: number): unknown {
    const response = object(value, "JSON-RPC response");
    if (response.id !== id) throw new Error("DEX adapter: mismatched JSON-RPC response id");
    if (response.error) {
      const err = object(response.error, "JSON-RPC error");
      throw new Error(`DEX adapter: RPC error ${String(err.code ?? "")}: ${String(err.message ?? "unknown error")}`);
    }
    if (!("result" in response)) throw new Error("DEX adapter: JSON-RPC response has no result");
    return response.result;
  }

  async function rpc(calls: RpcCall[], signal?: AbortSignal): Promise<unknown[]> {
    const results: unknown[] = [];
    let offset = 0;
    while (offset < calls.length) {
      const group = calls.slice(offset, offset + batchSize);
      const payload = group.map((call) => ({ jsonrpc: "2.0", id: nextId++, ...call }));
      const batch = group.length > 1;
      let body: unknown;
      let fallback = false;
      try {
        body = await requestJson(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(batch ? payload : payload[0]),
        }, signal);
      } catch (error) {
        if (batch && (error as { status?: number }).status === 400) fallback = true;
        else throw error;
      }
      if (batch && !fallback && body && typeof body === "object" && !Array.isArray(body)) {
        const error = (body as Obj).error;
        if (error && typeof error === "object") {
          const code = (error as Obj).code;
          if (code === -32600 || code === -32601) fallback = true;
        }
      }
      if (fallback) {
        batchSize = 1;
        continue;
      }
      if (batch) {
        if (!Array.isArray(body) || body.length !== payload.length) {
          throw new Error("DEX adapter: invalid JSON-RPC batch response");
        }
        const byId = new Map<unknown, unknown>();
        for (const item of body) {
          const entry = object(item, "JSON-RPC batch entry");
          if (byId.has(entry.id)) throw new Error("DEX adapter: duplicate JSON-RPC response id");
          byId.set(entry.id, entry);
        }
        for (const item of payload) results.push(decodeRpc(byId.get(item.id), item.id));
      } else {
        results.push(decodeRpc(body, payload[0].id));
      }
      offset += group.length;
    }
    return results;
  }

  function resolvePool(symbol: string): string | DexPool | undefined {
    if (options.resolvePool) return options.resolvePool(symbol);
    if (Object.prototype.hasOwnProperty.call(pools, symbol)) return pools[symbol];
    if (/^0x[0-9a-f]{40}$/i.test(symbol)) return symbol;
    return undefined;
  }

  function poolConfig(value: string | DexPool): DexPool {
    const config = typeof value === "string" ? { address: value } : value;
    const normalized = address(config.address);
    if (config.baseToken !== undefined && config.baseToken !== 0 && config.baseToken !== 1) {
      throw new Error("DEX adapter: baseToken must be 0 or 1");
    }
    if (config.protocol !== undefined && config.protocol !== "v2" && config.protocol !== "v3") {
      throw new Error("DEX adapter: protocol must be v2 or v3");
    }
    return { ...config, address: normalized };
  }

  async function getPool(config: DexPool, signal?: AbortSignal): Promise<PoolInfo> {
    const key = JSON.stringify(config);
    const cached = metadata.get(key);
    if (cached) return cached;
    let decimals0 = config.decimals0;
    let decimals1 = config.decimals1;
    if (decimals0 === undefined || decimals1 === undefined) {
      const tokens = await rpc([
        { method: "eth_call", params: [{ to: config.address, data: "0x0dfe1681" }, "latest"] },
        { method: "eth_call", params: [{ to: config.address, data: "0xd21220a7" }, "latest"] },
      ], signal);
      const addresses = tokens.map((token) => {
        const value = words(token, 1)[0];
        if (value >= 1n << 160n) throw new Error("DEX adapter: invalid token address returned by pool");
        return address(`0x${value.toString(16).padStart(40, "0")}`);
      });
      const missing = [0, 1].filter((i) => (i === 0 ? decimals0 : decimals1) === undefined);
      const values = await rpc(missing.map((i) => ({
        method: "eth_call",
        params: [{ to: addresses[i], data: "0x313ce567" }, "latest"],
      })), signal);
      missing.forEach((i, index) => {
        const value = integer(Number(words(values[index], 1)[0]), "token decimals", 0, 255);
        if (i === 0) decimals0 = value;
        else decimals1 = value;
      });
    }
    const info: PoolInfo = {
      address: config.address,
      baseToken: config.baseToken ?? 0,
      protocol: config.protocol ?? "v2",
      decimals0: integer(decimals0!, "decimals0", 0, 255),
      decimals1: integer(decimals1!, "decimals1", 0, 255),
    };
    boundedSet(metadata, key, info, 100);
    return info;
  }

  async function getBlocks(numbers: number[], signal?: AbortSignal): Promise<Map<number, BlockInfo>> {
    const unique = [...new Set(numbers)];
    const missing = unique.filter((n) => !blocks.has(n));
    const found = new Map<number, BlockInfo>();
    for (const n of unique) {
      const cached = blocks.get(n);
      if (cached) found.set(n, cached);
    }
    const values = await rpc(missing.map((n) => ({
      method: "eth_getBlockByNumber",
      params: [hex(n), false],
    })), signal);
    missing.forEach((n, i) => {
      const block = object(values[i], `block ${n}`);
      const number = quantity(block.number, "block number");
      if (number !== n) throw new Error("DEX adapter: mismatched block number");
      const info = { number, timestamp: quantity(block.timestamp, "block timestamp") };
      boundedSet(blocks, n, info, 5000);
      found.set(n, info);
    });
    return found;
  }

  async function loadRpc(request: DexBarRequest, config: DexPool, step: number): Promise<DexBar[]> {
    const signal = request.signal;
    if (!verifiedChain) {
      const [actual] = await rpc([{ method: "eth_chainId", params: [] }], signal);
      const id = quantity(actual, "chain id");
      if (id !== chainId) throw new Error(`DEX adapter: expected chain ${chainId}, received ${id}`);
      verifiedChain = true;
    }
    const pool = await getPool(config, signal);
    const [latestValue] = await rpc([{ method: "eth_blockNumber", params: [] }], signal);
    const latest = quantity(latestValue, "latest block");

    async function lowerBound(predicate: (timestamp: number) => boolean): Promise<number> {
      let lo = 0;
      let hi = latest + 1;
      while (lo < hi) {
        const mid = lo + Math.floor((hi - lo) / 2);
        const block = (await getBlocks([mid], signal)).get(mid)!;
        if (predicate(block.timestamp)) hi = mid;
        else lo = mid + 1;
      }
      return lo;
    }

    let end = latest;
    if (request.to !== undefined) {
      const latestBlock = (await getBlocks([latest], signal)).get(latest)!;
      if (latestBlock.timestamp > request.to) {
        end = (await lowerBound((timestamp) => timestamp > request.to!)) - 1;
      }
    }
    if (end < 0) return [];
    const start = request.from !== undefined
      ? await lowerBound((timestamp) => timestamp >= request.from!)
      : Math.max(0, end - lookback + 1);
    if (start > end) return [];
    if (end - start + 1 > maxBlocks) {
      throw new Error(`DEX adapter: requested range exceeds maxBlocks (${maxBlocks}); narrow the time range or use an HTTP candle service`);
    }

    type Swap = {
      block: number;
      transaction: number;
      log: number;
      price: number;
      volume: number;
    };
    const swaps: Swap[] = [];
    const seen = new Set<string>();
    const topic = pool.protocol === "v3" ? V3_SWAP_TOPIC : V2_SWAP_TOPIC;

    for (let fromBlock = start; fromBlock <= end; fromBlock += chunkSize) {
      const toBlock = Math.min(end, fromBlock + chunkSize - 1);
      const [result] = await rpc([{
        method: "eth_getLogs",
        params: [{ address: pool.address, fromBlock: hex(fromBlock), toBlock: hex(toBlock), topics: [topic] }],
      }], signal);
      if (!Array.isArray(result)) throw new Error("DEX adapter: invalid swap logs");
      for (const value of result) {
        const log = object(value, "swap log");
        if (log.removed === true) continue;
        if (address(log.address) !== pool.address) continue;
        if (!Array.isArray(log.topics) || String(log.topics[0]).toLowerCase() !== topic) continue;
        const block = quantity(log.blockNumber, "log block number");
        if (block < fromBlock || block > toBlock) throw new Error("DEX adapter: swap log outside requested block range");
        const logIndex = quantity(log.logIndex, "log index");
        const transaction = log.transactionIndex == null ? 0 : quantity(log.transactionIndex, "transaction index");
        const key = `${block}:${logIndex}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const data = words(log.data, 4);
        let amount0: bigint;
        let amount1: bigint;
        if (pool.protocol === "v3") {
          amount0 = abs(signed(data[0]));
          amount1 = abs(signed(data[1]));
        } else {
          amount0 = abs(data[0] - data[2]);
          amount1 = abs(data[1] - data[3]);
        }
        if (amount0 === 0n || amount1 === 0n) continue;
        const a0 = Number(amount0) / 10 ** pool.decimals0;
        const a1 = Number(amount1) / 10 ** pool.decimals1;
        const base = pool.baseToken === 0 ? a0 : a1;
        const quote = pool.baseToken === 0 ? a1 : a0;
        const price = quote / base;
        if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(base) || base <= 0) {
          throw new Error("DEX adapter: swap produced an invalid price or volume");
        }
        swaps.push({ block, transaction, log: logIndex, price, volume: base });
      }
    }

    swaps.sort((a, b) => a.block - b.block || a.transaction - b.transaction || a.log - b.log);
    const timestamps = await getBlocks(swaps.map((swap) => swap.block), signal);
    const candles = new Map<number, DexBar>();
    for (const swap of swaps) {
      const timestamp = timestamps.get(swap.block)!.timestamp;
      if (request.from !== undefined && timestamp < request.from) continue;
      if (request.to !== undefined && timestamp > request.to) continue;
      const time = Math.floor(timestamp / step) * step;
      const existing = candles.get(time);
      if (existing) {
        existing.high = Math.max(existing.high, swap.price);
        existing.low = Math.min(existing.low, swap.price);
        existing.close = swap.price;
        existing.volume += swap.volume;
      } else {
        candles.set(time, {
          time, open: swap.price, high: swap.price, low: swap.price,
          close: swap.price, volume: swap.volume,
        });
      }
    }
    return filterBars([...candles.values()].sort((a, b) => a.time - b.time), request);
  }

  async function loadHttp(request: DexBarRequest, resolved: string | DexPool | undefined): Promise<DexBar[]> {
    const path = options.httpPath ?? "/api/bars";
    const base = new URL(url, "http://localhost");
    base.pathname = `${base.pathname.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
    base.searchParams.set("symbol", request.symbol.trim());
    base.searchParams.set("interval", request.interval.trim());
    if (resolved !== undefined) base.searchParams.set("pool", poolConfig(resolved).address);
    if (request.from !== undefined) base.searchParams.set("from", String(request.from));
    if (request.to !== undefined) base.searchParams.set("to", String(request.to));
    const target = url.startsWith("/") ? `${base.pathname}${base.search}` : base.toString();
    const body = await requestJson(target, { method: "GET", headers: { accept: "application/json" } }, request.signal);
    return filterBars(parseHttpBars(body), request);
  }

  const feed: DexBarFeed = async (input) => {
    checkAbort(input.signal);
    const request = { ...input };
    const step = dexIntervalSeconds(request.interval);
    for (const name of ["from", "to"] as const) {
      const value = request[name];
      if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
        throw new Error(`DEX adapter: ${name} must be a non-negative Unix timestamp`);
      }
    }
    if (request.from !== undefined && request.to !== undefined && request.from > request.to) return [];
    const resolved = resolvePool(request.symbol.trim());
    if (hasRpc && resolved === undefined) {
      throw new Error(`DEX adapter: no pool configured for symbol "${request.symbol}"`);
    }
    const config = hasRpc ? poolConfig(resolved!) : undefined;
    const queueKey = JSON.stringify([request.symbol.trim(), request.interval.trim()]);
    const cacheKey = JSON.stringify([queueKey, request.from ?? null, request.to ?? null, resolved ?? null]);

    const previous = queues.get(queueKey) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => { release = resolve; });
    const tail = previous.then(() => current);
    queues.set(queueKey, tail);
    void tail.then(() => {
      if (queues.get(queueKey) === tail) queues.delete(queueKey);
    });

    try {
      if (request.signal) await abortable(previous, request.signal);
      else await previous;
      checkAbort(request.signal);
      const cached = cache.get(cacheKey);
      if (cached && cached.expires > Date.now()) return clone(cached.bars);
      if (cached) cache.delete(cacheKey);
      const started = generation;
      const bars = hasRpc ? await loadRpc(request, config!, step) : await loadHttp(request, resolved);
      checkAbort(request.signal);
      if (cacheTtlMs > 0 && started === generation) {
        boundedSet(cache, cacheKey, { expires: Date.now() + cacheTtlMs, bars: clone(bars) }, 100);
      }
      return bars;
    } finally {
      release();
    }
  };

  return Object.assign(feed, {
    clearCache() {
      generation++;
      cache.clear();
      blocks.clear();
      metadata.clear();
      verifiedChain = false;
    },
  });
}
