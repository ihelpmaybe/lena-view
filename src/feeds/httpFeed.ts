import type { Bar } from "../data/ohlc";
import type { BarFeed, BarFeedRequest, FeedSymbolMeta } from "./types.ts";
import { withFeedSymbols } from "./feedSymbols.ts";
import { barsFromJson, filterBarsByRange, type RawBarJson } from "./range.ts";

export type HttpFetchLike = typeof fetch;

export const DEFAULT_HTTP_TIMEOUT_MS = 15_000;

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
  const useTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0;
  if (!useTimeout && !externalSignal) {
    return init ? fetchFn(url, init) : fetchFn(url);
  }

  const controller = new AbortController();
  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  if (useTimeout) {
    timer = setTimeout(() => {
      controller.abort(new Error(`BarFeed HTTP request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  }

  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener("abort", onExternalAbort);
  }
}

/** Parse JSON body with request context on syntax errors. */
export async function parseHttpJson(res: Response, req: BarFeedRequest): Promise<unknown> {
  try {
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
  /** Request timeout in ms (default 15000; set 0 to disable). */
  timeoutMs?: number;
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
    const res = await fetchWithTimeout(
      opts.fetch ?? fetch,
      barsApiUrl(root, req),
      undefined,
      timeoutMs,
      req.signal,
    );
    if (!res.ok) {
      throw new Error(`BarFeed HTTP ${res.status} for ${req.symbol} ${req.interval}`);
    }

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
