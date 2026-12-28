import type { Bar } from "../data/ohlc";
import type { BarFeed, BarFeedRequest } from "./types";

export type PulsePool = {
  address: string;
  /** Base token in the pair. Default: 0. */
  baseToken?: 0 | 1;
  protocol?: "v2" | "v3";
  decimals0?: number;
  decimals1?: number;
};

export type PulseAdapterOptions = {
  /** Host-injected RPC (never shipped with a personal URL in this repo). */
  rpcUrl?: string;
  /** Optional HTTP candle service, as an alternative to RPC. */
  httpUrl?: string;
  httpPath?: string;
  resolvePool?: (symbol: string) => string | PulsePool | undefined;
  pools?: Record<string, string | PulsePool>;
  fetch?: typeof fetch;
  chainId?: number;
  lookbackBlocks?: number;
  blockChunkSize?: number;
  maxBlocks?: number;
  batchSize?: number;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
  cacheTtlMs?: number;
};

export type PulseAdapterFactory = (
  options: PulseAdapterOptions,
) => (request: BarFeedRequest) => Promise<Bar[]>;

export type PulseBarFeedOptions = PulseAdapterOptions & {
  /** Retained for compatibility with earlier hosts. */
  fixtureKey?: string;
  /** Supply the optional adapter directly, for example when the host bundles it itself. */
  adapter?: PulseAdapterFactory;
};

/** @deprecated Retained for compatibility. Unconfigured Pulse feeds remain offline. */
export const PULSE_BAR_FEED_STUB_NOTE =
  "createPulseBarFeed returns no bars when unconfigured; configure an endpoint to use the optional lena-view-pulsechain package.";

type PulseAdapterLoader = () => Promise<PulseAdapterFactory>;

/** Replaced by the repository's Vite apps with a lazy import of the separate package. */
const localPulseLoader: PulseAdapterLoader | null = null;

function optionalPackageName(): string {
  return "lena-view-pulsechain";
}

async function loadAdapter(): Promise<PulseAdapterFactory> {
  try {
    if (localPulseLoader) return await localPulseLoader();
    // Keep the optional package out of consumer bundles so offline hosts can build without it.
    const module = (await import(
      /* @vite-ignore */
      /* webpackIgnore: true */
      optionalPackageName()
    )) as { createDexCandleBarFeed: PulseAdapterFactory };
    return module.createDexCandleBarFeed;
  } catch (cause) {
    throw new Error(
      "Pulse feed requires the optional lena-view-pulsechain package. Install and build that package, or pass its createDexCandleBarFeed as adapter.",
      { cause },
    );
  }
}

/**
 * Optional PulseChain candle rail behind the same `BarFeed` contract.
 * The adapter is loaded only when a configured feed receives its first request.
 */
export function createPulseBarFeed(opts?: PulseBarFeedOptions): BarFeed {
  const { adapter, ...options }: PulseBarFeedOptions = { ...opts };
  delete options.fixtureKey;
  const configured = Boolean(options.rpcUrl?.trim() || options.httpUrl?.trim());
  if (!configured) {
    return async (request: BarFeedRequest) => {
      request.signal?.throwIfAborted();
      return [];
    };
  }

  let pending: Promise<(request: BarFeedRequest) => Promise<Bar[]>> | undefined;

  return async (request: BarFeedRequest) => {
    request.signal?.throwIfAborted();
    if (!pending) {
      pending = (async () => {
        const factory = adapter ?? (await loadAdapter());
        return factory(options);
      })();
      pending.catch(() => {
        pending = undefined;
      });
    }
    const current = pending;
    const feed = await current;
    request.signal?.throwIfAborted();
    return feed(request);
  };
}
