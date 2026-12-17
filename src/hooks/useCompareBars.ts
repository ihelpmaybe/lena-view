import { useEffect, useMemo, useState } from "react";
import type { Bar } from "../data/ohlc";
import { createDefaultBarFeed, defaultBarFeed } from "../feeds";
import { alignCompareBarsToMain } from "../chart/compareSeries";
import type { DeskState } from "./useDeskState";

function deskBarFeed(barFeed: DeskState["barFeed"], seedPrice: number) {
  if (barFeed === defaultBarFeed) {
    return createDefaultBarFeed({ seedPrice });
  }
  return barFeed;
}

/** Compare symbols → BarFeed (fixture / synthetic) legs aligned to main bar count. */
export function useCompareBars(desk: DeskState, mainBarCount: number) {
  const [compareBars, setCompareBars] = useState<Bar[][]>([]);
  const feedFactory = useMemo(
    () => (seedPrice: number) => deskBarFeed(desk.barFeed, seedPrice),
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
        try {
          const item = desk.watchlist.find((w) => w.symbol === sym);
          const seedPrice = item?.last ?? desk.symbol.last * 0.3;
          const feed = feedFactory(seedPrice);
          return await feed({ symbol: sym, interval: desk.interval });
        } catch {
          return [] as Bar[];
        }
      }),
    )
      .then((legs) => {
        if (!cancelled) setCompareBars(alignCompareBarsToMain(mainBarCount, legs));
      })
      .catch(() => {
        if (!cancelled) setCompareBars([]);
      });

    return () => {
      cancelled = true;
    };
  }, [desk.compare, desk.watchlist, desk.symbol.last, desk.interval, mainBarCount, feedFactory]);

  return compareBars;
}
