import type { WatchItem } from "../data/markets";
import type { BarFeed } from "../feeds";

export type ReplayState = {
  enabled: boolean;
  playing: boolean;
  /** Inclusive index into the loaded bar series */
  cursor: number;
  speed: number;
  hideFuture: boolean;
};

export const DEFAULT_REPLAY: ReplayState = {
  enabled: false,
  playing: false,
  cursor: 0,
  speed: 1,
  hideFuture: true,
};

export type DeskStateOptions = {
  /** Host BarFeed; when it exposes `symbols`, search uses that catalog. */
  barFeed?: BarFeed;
};

export type RightTab =
  | "watchlist"
  | "details"
  | "news"
  | "calendar"
  | "alerts"
  | "hotlist"
  | "ideas"
  | "objecttree";

export type BottomTab = "notes" | "replay" | "data";

export type ChartLayout = "single" | "dual" | "quad";

export type SymbolPickTarget = "main" | "pane2" | "pane3" | "pane4";

export type Ohlc = { o: number; h: number; l: number; c: number; v: number; chg: number };

export function watchlistSymbolAt(
  list: WatchItem[],
  index: number,
  fallback: WatchItem,
): WatchItem {
  if (list[index]) return list[index]!;
  if (list.length) return list[index % list.length]!;
  return fallback;
}

export function distinctPaneSymbol(
  list: WatchItem[],
  used: Set<string>,
  preferIndex: number,
  fallback: WatchItem,
): WatchItem {
  const direct = watchlistSymbolAt(list, preferIndex, fallback);
  if (!used.has(direct.symbol)) return direct;
  const alt = list.find((w) => !used.has(w.symbol));
  return alt ?? direct;
}

/** Run a localStorage-backed read safely (guards quota, private mode, corrupt JSON). */
export function safeStorageRead<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Run a localStorage-backed write safely (guards quota and disabled storage). */
export function safeStorageWrite(fn: () => void): void {
  try {
    fn();
  } catch {
    /* ignore storage quota / private mode errors */
  }
}
