import { useEffect, useMemo, useState } from "react";
import type { Bar } from "../data/ohlc";
import { createDefaultBarFeed, defaultBarFeed } from "../feeds";
import { alignCompareBarsToMain } from "../chart/compareSeries";
import type { DeskState } from "./useDeskState";

function deskBarFeed(desk: DeskState, seedPrice: number) {
  if (desk.barFeed === defaultBarFeed) {
    return createDefaultBarFeed({ seedPrice });
  }
  return desk.barFeed;
}

/** Compare symbols → BarFeed (fixture / synthetic) legs aligned to main bar count. */
export function useCompareBars(desk: DeskState, mainBarCount: number) {
  const [compareBars, setCompareBars] = useState<Bar[][]>([]);
  const feedFactory = useMemo(
    () => (seedPrice: number) => deskBarFeed(desk, seedPrice),
    [desk.barFeed],
  );

  useEffect(() => {
    let cancelled = false;
    const symbols = desk.compare;
    if (!symbols.length || mainBarCount <= 0) {
      setCompareBars([]);
      return;
    }

    void Promise.all(
      symbols.map(async (sym) => {
        const item = desk.watchlist.find((w) => w.symbol === sym);
        const seedPrice = item?.last ?? desk.symbol.last * 0.3;
        const feed = feedFactory(seedPrice);
        return feed({ symbol: sym, interval: desk.interval });
      }),
    ).then((legs) => {
      if (!cancelled) setCompareBars(alignCompareBarsToMain(mainBarCount, legs));
    });

    return () => {
      cancelled = true;
    };
  }, [desk.compare, desk.watchlist, desk.symbol.last, desk.interval, mainBarCount, feedFactory]);

  return compareBars;
}