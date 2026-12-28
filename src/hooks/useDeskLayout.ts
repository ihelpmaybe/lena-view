import { useCallback, useEffect, useState } from "react";
import { oneOf, usePersistentState } from "./usePersistentState";
import { WATCHLIST, type WatchItem } from "../data/markets";
import type { DeskPaneId, LinkedCrosshair, LinkedCrosshairPrice } from "../lib/deskCrosshairLink";
import { loadSymbolRecent, pushSymbolRecent } from "../lib/symbolRecent";
import {
  distinctPaneSymbol,
  safeStorageRead,
  type ChartLayout,
  type SymbolPickTarget,
} from "./deskTypes";

type Opts = {
  watchlist: WatchItem[];
  showSymbolSearch?: boolean;
  setShowSymbolSearch: (v: boolean) => void;
  setShowLayoutMenu: (v: boolean) => void;
};

function paneIndexForTarget(target: SymbolPickTarget): 0 | 1 | 2 | 3 {
  if (target === "pane2") return 1;
  if (target === "pane3") return 2;
  if (target === "pane4") return 3;
  return 0;
}

export function useDeskLayout({
  watchlist,
  showSymbolSearch,
  setShowSymbolSearch,
  setShowLayoutMenu,
}: Opts) {
  const restoreSymbol = (value: unknown): WatchItem | undefined => {
    if (!value || typeof value !== "object") return undefined;
    const item = value as WatchItem;
    if (typeof item.symbol !== "string" || !item.symbol.trim() ||
        typeof item.name !== "string" || typeof item.exchange !== "string" ||
        !Number.isFinite(item.last) || !Number.isFinite(item.changePct)) return undefined;
    return watchlist.find((w) => w.symbol === item.symbol) ?? item;
  };
  const [symbol, setSymbol] = usePersistentState<WatchItem>("symbol", () => watchlist[0] ?? WATCHLIST[0], restoreSymbol);
  const [symbolRecent, setSymbolRecent] = useState<string[]>(() =>
    safeStorageRead(() => loadSymbolRecent(), []),
  );
  const [chartLayout, setChartLayout] = usePersistentState<ChartLayout>("chartLayout", "single", oneOf(["single", "dual", "quad"]));
  const [activePane, setActivePane] = usePersistentState<0 | 1 | 2 | 3>("activePane", 0, oneOf([0, 1, 2, 3]));
  const [pane2Symbol, setPane2Symbol] = usePersistentState<WatchItem>(
    "pane2Symbol", () => watchlist[1] ?? watchlist[0] ?? WATCHLIST[1] ?? WATCHLIST[0], restoreSymbol,
  );
  const [pane3Symbol, setPane3Symbol] = usePersistentState<WatchItem>(
    "pane3Symbol", () => watchlist[2] ?? watchlist[1] ?? watchlist[0] ?? WATCHLIST[2] ?? WATCHLIST[0], restoreSymbol,
  );
  const [pane4Symbol, setPane4Symbol] = usePersistentState<WatchItem>(
    "pane4Symbol", () => watchlist[3] ?? watchlist[2] ?? watchlist[0] ?? WATCHLIST[3] ?? WATCHLIST[0], restoreSymbol,
  );
  const [symbolPickTarget, setSymbolPickTarget] = useState<SymbolPickTarget>("main");
  const [layoutName, setLayoutName] = usePersistentState("layoutName", "Untitled");
  const [linkedCrosshair, setLinkedCrosshair] = useState<LinkedCrosshair | null>(null);

  // If the symbol picker closes without a pick (Escape/backdrop), reset target to main.
  useEffect(() => {
    if (showSymbolSearch === false) {
      setSymbolPickTarget("main");
    }
  }, [showSymbolSearch]);

  const pickSymbol = useCallback(
    (item: WatchItem) => {
      const persisted = safeStorageRead(() => pushSymbolRecent(item.symbol), null);
      if (persisted) {
        setSymbolRecent(persisted);
      } else {
        const sym = item.symbol.trim().toUpperCase();
        if (sym) {
          setSymbolRecent((prev) => [sym, ...prev.filter((s) => s !== sym)].slice(0, 8));
        }
      }
      if (symbolPickTarget === "pane2" && chartLayout !== "single") setPane2Symbol(item);
      else if (symbolPickTarget === "pane3" && chartLayout === "quad") setPane3Symbol(item);
      else if (symbolPickTarget === "pane4" && chartLayout === "quad") setPane4Symbol(item);
      else setSymbol(item);
      setSymbolPickTarget("main");
      setShowSymbolSearch(false);
    },
    [chartLayout, symbolPickTarget, setShowSymbolSearch],
  );

  const openSymbolSearch = useCallback(
    (target: SymbolPickTarget = "main") => {
      const validTarget: SymbolPickTarget =
        chartLayout === "single"
          ? "main"
          : chartLayout === "dual" && (target === "pane3" || target === "pane4")
            ? "main"
            : target;
      setSymbolPickTarget(validTarget);
      setActivePane(paneIndexForTarget(validTarget));
      setShowSymbolSearch(true);
    },
    [chartLayout, setShowSymbolSearch],
  );

  const defaultPane2 = useCallback(() => {
    const alt = watchlist.find((w) => w.symbol !== symbol.symbol);
    return alt ?? watchlist[0] ?? symbol;
  }, [watchlist, symbol]);

  const publishLinkedCrosshair = useCallback(
    (source: DeskPaneId, time: number | null, logical?: number, price?: LinkedCrosshairPrice) => {
      if (time == null) {
        setLinkedCrosshair((prev) => prev && prev.source !== source ? prev : null);
        return;
      }
      setLinkedCrosshair((prev) => {
        if (prev?.source === source && prev.time === time && prev.logical === logical &&
            prev.price === price?.price && prev.symbol === price?.symbol) {
          return prev;
        }
        return { source, time: time as LinkedCrosshair["time"], logical, ...price };
      });
    },
    [],
  );

  const setChartLayoutMode = useCallback(
    (mode: ChartLayout) => {
      setChartLayout(mode);
      setShowLayoutMenu(false);
      setLinkedCrosshair(null);
      if (mode === "dual") {
        setLayoutName("Dual");
        setActivePane((p) => (p > 1 ? 0 : p));
        setSymbolPickTarget((t) => (t === "pane3" || t === "pane4" ? "main" : t));
        setPane2Symbol((p) => (p.symbol === symbol.symbol ? defaultPane2() : p));
      } else if (mode === "quad") {
        setLayoutName("4-pane");
        const used = new Set([symbol.symbol]);
        const p2 = distinctPaneSymbol(watchlist, used, 1, defaultPane2());
        used.add(p2.symbol);
        const p3 = distinctPaneSymbol(watchlist, used, 2, p2);
        used.add(p3.symbol);
        const p4 = distinctPaneSymbol(watchlist, used, 3, p3);
        setPane2Symbol(p2);
        setPane3Symbol(p3);
        setPane4Symbol(p4);
      } else {
        setLayoutName("Untitled");
        setActivePane(0);
        setSymbolPickTarget("main");
      }
    },
    [defaultPane2, setShowLayoutMenu, symbol.symbol, watchlist],
  );

  return {
    symbol,
    setSymbol,
    pickSymbol,
    symbolRecent,
    chartLayout,
    setChartLayout: setChartLayoutMode,
    restoreChartLayout: (mode: ChartLayout) => {
      setChartLayout(mode);
      setActivePane(0);
      setSymbolPickTarget("main");
      setLinkedCrosshair(null);
      setShowLayoutMenu(false);
    },
    activePane,
    setActivePane,
    pane2Symbol,
    setPane2Symbol,
    pane3Symbol,
    setPane3Symbol,
    pane4Symbol,
    setPane4Symbol,
    symbolPickTarget,
    setSymbolPickTarget,
    openSymbolSearch,
    layoutName,
    setLayoutName,
    linkedCrosshair,
    publishLinkedCrosshair,
  };
}
