import { useEffect, useState } from "react";
import type { WatchItem } from "../data/markets";
import { createDefaultBarFeed, defaultBarFeed } from "../feeds";
import type { DeskState } from "./useDeskState";

/** Refresh watchlist last / chg% from BarFeed (last bar vs prior close). */
export function useWatchlistQuotes(desk: DeskState): WatchItem[] {
  const base = desk.watchlist;
  const barFeed = desk.barFeed;
  const [rows, setRows] = useState<WatchItem[]>(base);

  useEffect(() => {
    setRows(base);
  }, [base]);

  useEffect(() => {
    let cancelled = false;
    if (!base.length) {
      setRows([]);
      return;
    }

    void Promise.all(
      base.map(async (w) => {
        try {
          const feed =
            barFeed === defaultBarFeed
              ? createDefaultBarFeed({ seedPrice: w.last })
              : barFeed;
          const bars = await feed({ symbol: w.symbol, interval: "1D" });
          if (!bars.length) return w;
          const last = bars[bars.length - 1]!.close;
          const prev = bars.length > 1 ? bars[bars.length - 2]!.close : bars[0]!.open;
          const changePct = prev ? ((last - prev) / prev) * 100 : w.changePct;
          return {
            ...w,
            last: Number.isFinite(last) ? last : w.last,
            changePct: Number.isFinite(changePct) ? changePct : w.changePct,
          };
        } catch {
          return w;
        }
      }),
    )
      .then((next) => {
        if (!cancelled) setRows(next);
      })
      .catch(() => {
        if (!cancelled) setRows(base);
      });

    return () => {
      cancelled = true;
    };
  }, [base, barFeed]);

  return rows;
}
