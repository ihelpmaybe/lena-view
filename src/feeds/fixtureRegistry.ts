import btc1h from "../../fixtures/ohlc/BTCUSD-1H.json" with { type: "json" };
import type { Bar } from "../data/ohlc";
import { WATCHLIST } from "../data/markets";
import type { FeedSymbolMeta } from "./types";
import { barsFromJson, feedKey, type RawBarJson } from "./range";

type FixtureFile = {
  symbol: string;
  interval: string;
  bars: RawBarJson[];
};

const FILES: FixtureFile[] = [btc1h as FixtureFile];

const FIXTURE_MAP = new Map<string, Bar[]>(
  FILES.map((f) => [feedKey(f.symbol, f.interval), barsFromJson(f.bars)]),
);

export function fixtureBarsFor(symbol: string, interval: string): Bar[] | undefined {
  const hit = FIXTURE_MAP.get(feedKey(symbol, interval));
  return hit ? hit.map((b) => ({ ...b })) : undefined;
}

export function listFixtureKeys(): string[] {
  return [...FIXTURE_MAP.keys()];
}

/** Unique symbols bundled in `fixtures/ohlc` (for feed metadata / offline search). */
export function listFixtureSymbolMetas(): FeedSymbolMeta[] {
  const seen = new Set<string>();
  const out: FeedSymbolMeta[] = [];
  for (const f of FILES) {
    const sym = f.symbol.trim().toUpperCase();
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