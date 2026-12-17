import btc1h from "../../fixtures/ohlc/BTCUSD-1H.json" with { type: "json" };
import type { Bar } from "../data/ohlc";
import { barsFromJson, feedKey, type RawBarJson } from "./range";
export { listFixtureKeys, listFixtureSymbolMetas } from "./fixtureLoader";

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