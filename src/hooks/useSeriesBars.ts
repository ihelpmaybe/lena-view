import { useEffect, useMemo, useState } from "react";
import type { Bar } from "../data/ohlc";
import type { IntervalId, WatchItem } from "../data/markets";
import { createDefaultBarFeed, defaultBarFeed, type BarFeed } from "../feeds";
import type { DeskState } from "./useDeskState";

/** Shared raw OHLC series — `rebuildSeries` applies Heikin Ashi when `chartStyle` is heikin. */
export function useSymbolBars(
  symbol: WatchItem,
  interval: IntervalId,
  barFeed: BarFeed,
) {
  const [bars, setBars] = useState<Bar[]>([]);
  const feed = useMemo(() => {
    if (barFeed === defaultBarFeed) {
      return createDefaultBarFeed({ seedPrice: symbol.last });
    }
    return barFeed;
  }, [barFeed, symbol.last]);

  useEffect(() => {
    let cancelled = false;
    void feed({
      symbol: symbol.symbol,
      interval,
    })
      .then((next) => {
        if (!cancelled) setBars(next);
      })
      .catch(() => {
        if (!cancelled) setBars([]);
      });
    return () => {
      cancelled = true;
    };
  }, [feed, symbol.symbol, interval]);

  return bars;
}

export function useSeriesBars(desk: DeskState) {
  return useSymbolBars(desk.symbol, desk.interval, desk.barFeed);
}
