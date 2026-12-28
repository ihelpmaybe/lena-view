import { useEffect, useMemo, useState } from "react";
import type { Bar } from "../data/ohlc";
import type { IntervalId, WatchItem } from "../data/markets";
import { createDefaultBarFeed, defaultBarFeed, type BarFeed } from "../feeds";
import type { DeskState } from "./useDeskState";

/** Shared raw OHLC series — `rebuildSeries` applies Heikin Ashi when `chartStyle` is heikin. */
export function useSymbolBarsState(
  symbol: WatchItem,
  interval: IntervalId,
  barFeed: BarFeed,
  live = false,
) {
  const [bars, setBars] = useState<Bar[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const feed = useMemo(() => {
    if (barFeed === defaultBarFeed) {
      return createDefaultBarFeed({ seedPrice: symbol.last });
    }
    return barFeed;
  }, [barFeed, symbol.last]);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    void Promise.resolve()
      .then(() =>
        feed({
          symbol: symbol.symbol,
          interval,
        }),
      )
      .then((next) => {
        if (!cancelled) {
          setBars(next);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setBars([]);
          setError(err instanceof Error ? err.message : String(err || "Unknown error"));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [feed, symbol.symbol, interval, attempt]);

  useEffect(() => {
    if (!live || barFeed === defaultBarFeed) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const poll = async () => {
      try {
        const next = await feed({ symbol: symbol.symbol, interval, signal: controller.signal });
        if (!cancelled) {
          setBars(next);
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err || "Unknown error"));
        }
      } finally {
        if (!cancelled) timer = setTimeout(() => void poll(), 5000);
      }
    };
    timer = setTimeout(() => void poll(), 5000);
    return () => {
      cancelled = true;
      controller.abort();
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [live, barFeed, feed, symbol.symbol, interval]);

  return { bars, error, retry: () => setAttempt((n) => n + 1) };
}

export function useSymbolBars(
  symbol: WatchItem,
  interval: IntervalId,
  barFeed: BarFeed,
) {
  return useSymbolBarsState(symbol, interval, barFeed).bars;
}

export function useSeriesBars(desk: DeskState) {
  return useSymbolBars(desk.symbol, desk.interval, desk.barFeed);
}
