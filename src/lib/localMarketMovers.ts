import type { WatchItem } from "../data/markets";
import type { Bar } from "../data/ohlc";

export type MoverCategory = "active" | "gainers" | "losers" | "volume";

export type MarketMover = WatchItem & {
  volume: number | null;
  relativeVolume: number | null;
  barCount: number;
};

export function moverFromBars(item: WatchItem, bars: Bar[], lookback: number): MarketMover | null {
  if (!bars.length) return null;
  const lastBar = bars[bars.length - 1]!;
  if (!Number.isFinite(lastBar.close)) return null;
  const n = Math.max(1, Math.floor(Number.isFinite(lookback) ? lookback : 1));
  const start = Math.max(0, bars.length - n);
  const reference = start > 0 ? bars[start - 1]!.close : bars[0]!.open;
  if (!Number.isFinite(reference) || reference === 0) return null;
  const changePct = ((lastBar.close - reference) / Math.abs(reference)) * 100;
  if (!Number.isFinite(changePct)) return null;

  let volume = 0;
  for (let i = start; i < bars.length; i++) {
    const v = bars[i]!.volume;
    if (Number.isFinite(v) && v > 0) volume += v;
  }

  const previousStart = Math.max(0, start - 20);
  let previousVolume = 0;
  let previousCount = 0;
  for (let i = previousStart; i < start; i++) {
    const v = bars[i]!.volume;
    if (Number.isFinite(v) && v >= 0) {
      previousVolume += v;
      previousCount++;
    }
  }
  const currentCount = bars.length - start;
  const baseline = previousCount ? previousVolume / previousCount : 0;
  return {
    ...item,
    last: lastBar.close,
    changePct,
    volume,
    relativeVolume: baseline > 0 ? volume / currentCount / baseline : null,
    barCount: currentCount,
  };
}

export function rankMarketMovers(
  rows: MarketMover[],
  category: MoverCategory,
  exchange = "",
  minChange = 0,
): MarketMover[] {
  const threshold = Number.isFinite(minChange) && minChange > 0 ? minChange : 0;
  const filtered = rows.filter((r) => {
    if (exchange && r.exchange !== exchange) return false;
    if (!Number.isFinite(r.changePct)) return false;
    if (Math.abs(r.changePct) < threshold) return false;
    if (category === "gainers") return r.changePct > 0;
    if (category === "losers") return r.changePct < 0;
    return true;
  });
  return filtered.sort((a, b) => {
    let diff = 0;
    if (category === "gainers") diff = b.changePct - a.changePct;
    else if (category === "losers") diff = a.changePct - b.changePct;
    else if (category === "volume") diff = (b.volume ?? -1) - (a.volume ?? -1);
    else diff = Math.abs(b.changePct) - Math.abs(a.changePct);
    return diff || a.symbol.localeCompare(b.symbol);
  });
}
