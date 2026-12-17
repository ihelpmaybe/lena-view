import type { Bar } from "../data/ohlc";
import type { BarFeed, BarFeedRequest, FeedSymbolMeta } from "./types.ts";
import { withFeedSymbols } from "./feedSymbols.ts";
import { barsFromJson, filterBarsByRange, type RawBarJson } from "./range.ts";

export type HttpFetchLike = typeof fetch;

export const DEFAULT_HTTP_TIMEOUT_MS = 15_000;
const MAX_TIMER_MS = 2_147_483_647;

function abortReasonError(reason: unknown): unknown {
  if (reason !== undefined) return reason;
  if (typeof DOMException === "function") {
    return new DOMException("The operation was aborted.", "AbortError");
  }
  return Object.assign(new Error("The operation was aborted."), { name: "AbortError" });
}

/** Build `GET /api/bars?...` for a BarFeed request. */
export function barsApiUrl(baseUrl: string, req: BarFeedRequest): string {
  const root = baseUrl.replace(/\/+$/, "");
  const params = new URLSearchParams({
    symbol: req.symbol.trim(),
    interval: req.interval.trim(),
  });
  if (typeof req.from === "number" && Number.isFinite(req.from)) {
    params.set("from", String(req.from));
  }
  if (typeof req.to === "number" && Number.isFinite(req.to)) {
    params.set("to", String(req.to));
  }
  return `${root}/api/bars?${params.toString()}`;
}

/** Run `fetchFn` with an optional timeout and caller AbortSignal, always cleaning up timers/listeners. */
export async function fetchWithTimeout(
  fetchFn: HttpFetchLike,
  url: string,
  init: RequestInit | undefined,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const signal = externalSignal ?? init?.signal ?? undefined;
  if (signal?.aborted) {
    throw abortReasonError(signal.reason);
  }
  if (init?.signal && init.signal !== signal && init.signal.aborted) {
    throw abortReasonError(init.signal.reason);
  }

  const useTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0;
  if (!useTimeout && !signal) {
    return init ? fetchFn(url, init) : fetchFn(url);
  }

  const controller = new AbortController();
  const extraSignal = init?.signal && init.signal !== signal ? init.signal : undefined;
  const onExternalAbort = () => {
    controller.abort(signal?.reason);
  };
  const onExtraAbort = () => {
    controller.abort(extraSignal?.reason);
  };

  if (signal) {
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }
  if (extraSignal) {
    extraSignal.addEventListener("abort", onExtraAbort, { once: true });
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  if (useTimeout) {
    const clampedMs = Math.min(timeoutMs, MAX_TIMER_MS);
    timer = setTimeout(() => {
      controller.abort(new Error(`BarFeed HTTP request timed out after ${timeoutMs}ms`));
    }, clampedMs);
  }

  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onExternalAbort);
    if (extraSignal) extraSignal.removeEventListener("abort", onExtraAbort);
  }
}

/** Parse JSON body with request context on syntax errors; returns `[]` for 204/205 or empty bodies. */
export async function parseHttpJson(res: Response, req: BarFeedRequest): Promise<unknown> {
  if (res.status === 204 || res.status === 205) return [];
  if (res.headers?.get?.("content-length")?.trim() === "0") return [];
  try {
    if (
      typeof res.text === "function" &&
      ((typeof Response !== "undefined" && res instanceof Response) ||
        typeof res.json !== "function")
    ) {
      const raw = await res.text();
      if (!raw.trim()) return [];
      return JSON.parse(raw);
    }
    return await res.json();
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `BarFeed HTTP invalid JSON for ${req.symbol} ${req.interval}: ${detail}`,
    );
  }
}

/**
 * Optional HTTP JSON adapter — not used by the desk by default.
 *
 * Expected response shape (any of):
 * - `Bar[]`
 * - `{ bars: Bar[] }`
 *
 * Example: `GET ${baseUrl}/api/bars?symbol=BTCUSD&interval=1H&from=...&to=...`
 *
 * For ETag + in-memory revalidation see `createCachedHttpBarFeed` and `docs/barfeed-http-cache.md`.
 */
export type HttpBarFeedOptions = {
  fetch?: HttpFetchLike;
  /** When set, hosts can drive symbol search from the same feed bundle. */
  symbols?: FeedSymbolMeta[];
  /** Request timeout in ms (default 15000; <= 0 disables timeout). */
  timeoutMs?: number;
  /** Optional custom request headers (cloned per request, never mutated). */
  headers?: HeadersInit;
};

export function createHttpBarFeed(baseUrl: string, options?: HttpBarFeedOptions): BarFeed;
export function createHttpBarFeed(
  baseUrl: string,
  fetchFn?: HttpFetchLike,
  symbols?: FeedSymbolMeta[],
): BarFeed;
export function createHttpBarFeed(
  baseUrl: string,
  optionsOrFetch: HttpBarFeedOptions | HttpFetchLike = fetch,
  symbols?: FeedSymbolMeta[],
): BarFeed {
  const root = baseUrl.replace(/\/+$/, "");
  const opts: HttpBarFeedOptions =
    typeof optionsOrFetch === "function"
      ? { fetch: optionsOrFetch, symbols }
      : (optionsOrFetch ?? {});
  const timeoutMs = opts.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS;

  const feed: BarFeed = async (req) => {
    const init = opts.headers !== undefined ? { headers: new Headers(opts.headers) } : undefined;
    const res = await fetchWithTimeout(
      opts.fetch ?? fetch,
      barsApiUrl(root, req),
      init,
      timeoutMs,
      req.signal,
    );
    if (!res.ok) {
      throw new Error(`BarFeed HTTP ${res.status} for ${req.symbol} ${req.interval}`);
    }
    if (res.status === 204 || res.status === 205) return [];

    const body = await parseHttpJson(res, req);
    const rows = normalizeHttpBody(body);
    return filterBarsByRange(rows, req.from, req.to);
  };

  return opts.symbols?.length ? withFeedSymbols(feed, opts.symbols) : feed;
}

export function normalizeHttpBody(body: unknown): Bar[] {
  if (Array.isArray(body)) return barsFromJson(body as RawBarJson[]);
  if (body && typeof body === "object" && Array.isArray((body as { bars?: unknown }).bars)) {
    return barsFromJson((body as { bars: RawBarJson[] }).bars);
  }
  throw new Error("BarFeed HTTP: expected Bar[] or { bars: Bar[] }");
}
