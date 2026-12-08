import type { Bar } from "../data/ohlc";
import type { BarFeed, BarFeedRequest } from "./types.ts";
import { feedKey } from "./range.ts";
import { barsApiUrl, normalizeHttpBody, type HttpFetchLike } from "./httpFeed.ts";

/** Stable cache key for a BarFeed HTTP range request. */
export function barFeedRequestCacheKey(req: BarFeedRequest): string {
  const base = feedKey(req.symbol, req.interval);
  const from = req.from == null ? "" : String(req.from);
  const to = req.to == null ? "" : String(req.to);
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
  private readonly order: string[] = [];
  private readonly map = new Map<string, HttpBarFeedCacheEntry>();

  constructor(policy?: HttpBarFeedCachePolicy) {
    this.maxEntries = Math.max(1, policy?.maxEntries ?? 32);
  }

  get(key: string): HttpBarFeedCacheEntry | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt != null && Date.now() > entry.expiresAt) {
      this.delete(key);
      return undefined;
    }
    this.touch(key);
    return entry;
  }

  set(key: string, entry: HttpBarFeedCacheEntry): void {
    if (this.map.has(key)) this.touch(key);
    else this.order.push(key);
    this.map.set(key, entry);
    while (this.map.size > this.maxEntries) {
      const oldest = this.order.shift();
      if (oldest) this.map.delete(oldest);
    }
  }

  delete(key: string): void {
    this.map.delete(key);
    const i = this.order.indexOf(key);
    if (i >= 0) this.order.splice(i, 1);
  }

  clear(): void {
    this.map.clear();
    this.order.length = 0;
  }

  private touch(key: string): void {
    const i = this.order.indexOf(key);
    if (i >= 0) this.order.splice(i, 1);
    this.order.push(key);
  }
}

export type CachedHttpBarFeedOptions = {
  cache?: HttpBarFeedMemoryCache;
  policy?: HttpBarFeedCachePolicy;
  fetch?: HttpFetchLike;
};

/**
 * HTTP JSON BarFeed with in-memory cache + ETag revalidation (`If-None-Match` → 304).
 * No paid data — same contract as `createHttpBarFeed`; host supplies `baseUrl`.
 */
export function createCachedHttpBarFeed(
  baseUrl: string,
  options?: CachedHttpBarFeedOptions,
): BarFeed {
  const root = baseUrl.replace(/\/$/, "");
  const policy = options?.policy ?? {};
  const defaultMaxAgeSec = policy.defaultMaxAgeSec ?? 0;
  const cache = options?.cache ?? new HttpBarFeedMemoryCache(policy);
  const fetchFn = options?.fetch ?? fetch;

  return async (req) => {
    const key = barFeedRequestCacheKey(req);
    const cached = cache.get(key);
    const url = barsApiUrl(root, req);
    const headers = new Headers();
    if (cached?.etag) headers.set("If-None-Match", cached.etag);

    const res = await fetchFn(url, { headers });

    if (res.status === 304) {
      if (!cached?.bars) {
        throw new Error("BarFeed HTTP 304 without cached body");
      }
      return cached.bars;
    }

    if (!res.ok) {
      throw new Error(`BarFeed HTTP ${res.status} for ${req.symbol} ${req.interval}`);
    }

    const body: unknown = await res.json();
    const bars = normalizeHttpBody(body);
    const etag = res.headers.get("etag") ?? undefined;
    const maxAge =
      parseCacheControlMaxAge(res.headers.get("cache-control")) ?? defaultMaxAgeSec;
    const expiresAt =
      maxAge > 0 ? Date.now() + maxAge * 1000 : undefined;

    cache.set(key, { bars, etag, expiresAt });
    return bars;
  };
}