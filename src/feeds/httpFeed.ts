import type { Bar } from "../data/ohlc";
import type { BarFeed, BarFeedRequest, FeedSymbolMeta } from "./types.ts";
import { withFeedSymbols } from "./feedSymbols.ts";
import { barsFromJson, filterBarsByRange, type RawBarJson } from "./range.ts";

export type HttpFetchLike = typeof fetch;

/** Build `GET /api/bars?...` for a BarFeed request. */
export function barsApiUrl(baseUrl: string, req: BarFeedRequest): string {
  const root = baseUrl.replace(/\/$/, "");
  const params = new URLSearchParams({ symbol: req.symbol, interval: req.interval });
  if (req.from != null) params.set("from", String(req.from));
  if (req.to != null) params.set("to", String(req.to));
  return `${root}/api/bars?${params.toString()}`;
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
  const root = baseUrl.replace(/\/$/, "");
  const opts: HttpBarFeedOptions =
    typeof optionsOrFetch === "function"
      ? { fetch: optionsOrFetch, symbols }
      : (optionsOrFetch ?? {});

  const feed: BarFeed = async (req) => {
    const res = await (opts.fetch ?? fetch)(barsApiUrl(root, req));
    if (!res.ok) {
      throw new Error(`BarFeed HTTP ${res.status} for ${req.symbol} ${req.interval}`);
    }

    const body: unknown = await res.json();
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