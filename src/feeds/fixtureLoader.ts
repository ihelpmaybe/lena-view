import type { Bar } from "../data/ohlc";
import { WATCHLIST } from "../data/markets";
import type { FeedSymbolMeta } from "./types";
import { barsFromJson, feedKey, type RawBarJson } from "./range";

type FixtureFile = {
  symbol: string;
  interval: string;
  bars: RawBarJson[];
};

type FixtureEntry = {
  symbol: string;
  interval: string;
  load: () => Promise<FixtureFile>;
};

const FIXTURE_ENTRIES: FixtureEntry[] = [
  {
    symbol: "BTCUSD",
    interval: "1H",
    load: async () => {
      // Vite serves JSON as a JavaScript module; Node requires the JSON import attribute.
      const mod = import.meta.env
        ? await import("../../fixtures/ohlc/BTCUSD-1H.json")
        : await import("../../fixtures/ohlc/BTCUSD-1H.json", {
            with: { type: "json" },
          });
      return mod.default as FixtureFile;
    },
  },
];

const ENTRY_MAP = new Map<string, FixtureEntry>(
  FIXTURE_ENTRIES.map((e) => [feedKey(e.symbol, e.interval), e]),
);

const LOADED_CACHE = new Map<string, Promise<Bar[]>>();

/** Lazily load and parse a bundled fixture without statically inlining its JSON into callers. */
export async function loadFixtureBarsFor(
  symbol: string,
  interval: string,
): Promise<Bar[] | undefined> {
  const key = feedKey(symbol, interval);
  const entry = ENTRY_MAP.get(key);
  if (!entry) return undefined;
  let pending = LOADED_CACHE.get(key);
  if (!pending) {
    const loading = entry.load().then((doc) => barsFromJson(doc.bars));
    pending = loading.catch((error: unknown) => {
      if (LOADED_CACHE.get(key) === pending) LOADED_CACHE.delete(key);
      throw error;
    });
    LOADED_CACHE.set(key, pending);
  }
  const bars = await pending;
  return bars.map((b) => ({ ...b }));
}

export function listFixtureKeys(): string[] {
  return [...ENTRY_MAP.keys()];
}

/** Unique symbols bundled in `fixtures/ohlc` (for feed metadata / offline search). */
export function listFixtureSymbolMetas(): FeedSymbolMeta[] {
  const seen = new Set<string>();
  const out: FeedSymbolMeta[] = [];
  for (const entry of FIXTURE_ENTRIES) {
    const sym = entry.symbol.trim().toUpperCase();
    if (!sym || seen.has(sym)) continue;
    seen.add(sym);
    const known = WATCHLIST.find((w) => w.symbol === sym);
    out.push({
      symbol: sym,
      name: known?.name ?? sym,
      exchange: known?.exchange ?? "FIXTURE",
    });
  }
  return out;
}
