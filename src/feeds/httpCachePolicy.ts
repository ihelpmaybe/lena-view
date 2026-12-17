import type { Bar } from "../data/ohlc";
import type { BarFeed, BarFeedRequest, FeedSymbolMeta } from "./types.ts";
import { withFeedSymbols } from "./feedSymbols.ts";
import { feedKey, filterBarsByRange } from "./range.ts";
import {
  barsApiUrl,
  DEFAULT_HTTP_TIMEOUT_MS,
  fetchWithTimeout,
  normalizeHttpBody,
  parseHttpJson,
  type HttpFetchLike,
} from "./httpFeed.ts";

/** Stable cache key for a BarFeed HTTP range request. */
export function barFeedRequestCacheKey(req: BarFeedRequest): string {
  const base = feedKey(req.symbol, req.interval);
  const from = typeof req.from === "number" && Number.isFinite(req.from) ? String(req.from) : "";
  const to = typeof req.to === "number" && Number.isFinite(req.to) ? String(req.to) : "";
  return `${base}|${from}|${to}`;
}

/** Read `max-age` from a Cache-Control header (seconds), if present. */
export function parseCacheControlMaxAge(header: string | null | undefined): number | undefined {
  if (!header) return undefined;
  const match = /(?:^|,)\s*max-age\s*=\s*(\d+)/i.exec(header);
  if (!match) return undefined;
  const sec = Number.parseInt(match[1]!, 10);
  return Number.isFinite(sec) && sec >= 0 ? sec : undefined;
}

function hasCacheControlNoStore(header: string | null | undefined): boolean {
  if (!header) return false;
  return /(?:^|,)\s*no-store(?:\s*,|\s*$)/i.test(header);
}

function cloneBars(bars: Bar[]): Bar[] {
  return bars.map((b) => ({ ...b }));
}

export type HttpBarFeedCacheEntry = {
  bars: Bar[];
  etag?: string;
  /** Unix ms — entry ignored after this when set. */
  expiresAt?: number;
};

export type HttpBarFeedCachePolicy = {
  /** In-memory entry cap (oldest dropped first). Default 32. */
  maxEntries?: number;
  /** Used when the response has no Cache-Control max-age. Default 0 (ETag only). */
  defaultMaxAgeSec?: number;
};

export class HttpBarFeedMemoryCache {
  private readonly maxEntries: number;
  /** Insertion-ordered Map used as an O(1) LRU store. */
  private readonly map = new Map<string, HttpBarFeedCacheEntry>();

  constructor(policy?: HttpBarFeedCachePolicy) {
    const cap = policy?.maxEntries;
    this.maxEntries =
      typeof cap === "number" && Number.isFinite(cap) && cap >= 1 ? Math.floor(cap) : 32;
  }

  get(key: string): HttpBarFeedCacheEntry | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt != null && Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    this.touch(key, entry);
    return entry;
  }

  set(key: string, entry: HttpBarFeedCacheEntry): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, entry);
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next();
      if (oldest.done) break;
      this.map.delete(oldest.value);
    }
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  private touch(key: string, entry: HttpBarFeedCacheEntry): void {
    this.map.delete(key);
    this.map.set(key, entry);
  }
}

export type CachedHttpBarFeedOptions = {
  cache?: HttpBarFeedMemoryCache;
  policy?: HttpBarFeedCachePolicy;
  fetch?: HttpFetchLike;
  /** When set, hosts can drive symbol search from the same feed bundle. */
  symbols?: FeedSymbolMeta[];
  /** Request timeout in ms (default 15000; set 0 to disable). */
  timeoutMs?: number;
};

/**
 * HTTP JSON BarFeed with in-memory cache + ETag revalidation (`If-None-Match` → 304).
 * No paid data — same contract as `createHttpBarFeed`; host supplies `baseUrl`.
 */
export function createCachedHttpBarFeed(
  baseUrl: string,
  options?: CachedHttpBarFeedOptions,
): BarFeed {
  const root = baseUrl.replace(/\/+$/, "");
  const policy = options?.policy ?? {};
  const defaultMaxAgeSec =
    typeof policy.defaultMaxAgeSec === "number" &&
    Number.isFinite(policy.defaultMaxAgeSec) &&
    policy.defaultMaxAgeSec >= 0
      ? policy.defaultMaxAgeSec
      : 0;
  const cache = options?.cache ?? new HttpBarFeedMemoryCache(policy);
  const fetchFn = options?.fetch ?? fetch;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS;
  /** Monotonic per-key request counter to prevent slower stale responses from clobbering newer cache entries. */
  const latestSeq = new Map<string, number>();

  const feed: BarFeed = async (req) => {
    const key = barFeedRequestCacheKey(req);
    const seq = (latestSeq.get(key) ?? 0) + 1;
    latestSeq.set(key, seq);

    const cached = cache.get(key);
    const url = barsApiUrl(root, req);
    const headers = new Headers();
    if (cached?.etag) headers.set("If-None-Match", cached.etag);

    const res = await fetchWithTimeout(fetchFn, url, { headers }, timeoutMs, req.signal);
    const cacheControl = res.headers?.get?.("cache-control");
    const responseEtag = res.headers?.get?.("etag") ?? undefined;

    if (res.status === 304) {
      if (!cached?.bars) {
        throw new Error("BarFeed HTTP 304 without cached body");
      }
      if (latestSeq.get(key) === seq) {
        if (hasCacheControlNoStore(cacheControl)) {
          cache.delete(key);
        } else {
          const maxAge = parseCacheControlMaxAge(cacheControl) ?? defaultMaxAgeSec;
          const expiresAt = maxAge > 0 ? Date.now() + maxAge * 1000 : cached.expiresAt;
          cache.set(key, {
            bars: cached.bars,
            etag: responseEtag ?? cached.etag,
            expiresAt,
          });
        }
      }
      return cloneBars(cached.bars);
    }

    if (!res.ok) {
      throw new Error(`BarFeed HTTP ${res.status} for ${req.symbol} ${req.interval}`);
    }

    const body = await parseHttpJson(res, req);
    const bars = filterBarsByRange(normalizeHttpBody(body), req.from, req.to);
    const maxAge = parseCacheControlMaxAge(cacheControl) ?? defaultMaxAgeSec;
    const expiresAt = maxAge > 0 ? Date.now() + maxAge * 1000 : undefined;

    if (latestSeq.get(key) === seq && !hasCacheControlNoStore(cacheControl)) {
      cache.set(key, { bars: cloneBars(bars), etag: responseEtag, expiresAt });
    }
    return bars;
  };

  return options?.symbols?.length ? withFeedSymbols(feed, options.symbols) : feed;
}
