import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CHART_STYLES,
  INTERVALS,
  type ChartStyleId,
  type IntervalId,
} from "../data/markets";
import type { ActiveIndicator } from "../chart/types";
import type { Bar } from "../data/ohlc";
import { defaultBarFeed, type BarFeed } from "../feeds";
import { watchlistFromFeed } from "../feeds/symbolCatalog";
import { activeIndicatorFromName } from "../lib/indicatorPresets";
import { DRAW_TOOLS, type DrawToolId } from "../data/tools";
import { loadDeskChromePrefs, saveDeskChromePrefs } from "../lib/deskChromePrefs";
import { loadToolFavorites, saveToolFavorites } from "../lib/toolFavorites";
import {
  isWatchlistFavorite,
  loadWatchlistFavorites,
  toggleWatchlistFavorite,
} from "../lib/watchlistFavorites";
import {
  type ChartTimezone,
  loadChartTimezone,
  loadStayInDrawing,
  saveChartTimezone,
  saveStayInDrawing,
} from "../lib/deskPrefs";
import {
  safeStorageRead,
  safeStorageWrite,
  type BottomTab,
  type DeskStateOptions,
  type Ohlc,
  type RightTab,
} from "./deskTypes";
import { usePersistentState, oneOf } from "./usePersistentState";
import { usePersistentCsv } from "./usePersistentCsv";
import { useDeskAlerts } from "./useDeskAlerts";
import { useDeskCompare } from "./useDeskCompare";
import { useDeskDrawings } from "./useDeskDrawings";
import { useDeskLayout } from "./useDeskLayout";
import { useDeskModals } from "./useDeskModals";
import { useDeskReplay } from "./useDeskReplay";

export {
  DEFAULT_REPLAY,
  type BottomTab,
  type ChartLayout,
  type DeskStateOptions,
  type Ohlc,
  type ReplayState,
  type RightTab,
  type SymbolPickTarget,
} from "./deskTypes";

const TOOL_FAVORITES_MAX = 8;
const DEFAULT_TOOL_FAVORITES: DrawToolId[] = [
  "trend",
  "horz",
  "fibRetrace",
  "rect",
  "text",
  "measure",
];

export function useDeskState(options?: DeskStateOptions) {
  const chromePrefs = useMemo(
    () => safeStorageRead(() => loadDeskChromePrefs(), {}),
    [],
  );
  const { csvBars, csvLabel, setCsvBars, setCsvLabel } = usePersistentCsv();
  const [mtfOverlay, setMtfOverlay] = usePersistentState("mtfOverlay", false);
  const [mockWsRunning, setMockWsRunning] = useState(false);

  const barFeed = useMemo<BarFeed>(() => {
    if (csvBars?.length) {
      const snapshot = csvBars.slice();
      return async () => snapshot.slice();
    }
    return options?.barFeed ?? defaultBarFeed;
  }, [csvBars, options?.barFeed]);
  const watchlist = useMemo(() => watchlistFromFeed(barFeed), [barFeed]);

  const modals = useDeskModals();
  const layout = useDeskLayout({
    watchlist,
    showSymbolSearch: modals.showSymbolSearch,
    setShowSymbolSearch: modals.setShowSymbolSearch,
    setShowLayoutMenu: modals.setShowLayoutMenu,
  });

  const [interval, setInterval] = usePersistentState<IntervalId>("interval", "1H", (v) => typeof v === "string" &&
    (INTERVALS.some((x) => x.id === v) || (/^[1-9]\d*[sm]$/.test(v) && Number.isFinite(Number(v.slice(0, -1)))))
      ? v as IntervalId : undefined);
  const [chartStyle, setChartStyle] = usePersistentState<ChartStyleId>("chartStyle", "candles", oneOf(CHART_STYLES.map((x) => x.id)));
  const [tool, setTool] = usePersistentState<DrawToolId>("tool", "cursor", oneOf(DRAW_TOOLS.map((x) => x.id)));
  const [logScale, setLogScale] = usePersistentState("logScale", true);
  const [autoScale, setAutoScale] = usePersistentState("autoScale", true);
  const [pctScale, setPctScale] = usePersistentState("pctScale", false);
  const [invertScale, setInvertScale] = usePersistentState("invertScale", false);
  const [magnet, setMagnet] = usePersistentState<"off" | "weak" | "strong">("magnet", "weak", oneOf(["off", "weak", "strong"] as const));
  const [stayInDrawing, setStayInDrawing] = useState(
    () => chromePrefs.stayInDrawing ?? safeStorageRead(() => loadStayInDrawing(), false),
  );
  const [chartTimezone, setChartTimezone] = useState<ChartTimezone>(() => {
    const saved = chromePrefs.chartTimeZone;
    if (saved && typeof saved === "string") return saved as ChartTimezone;
    return safeStorageRead(() => loadChartTimezone(), "local");
  });
  const [favoriteTools, setFavoriteTools] = useState<DrawToolId[]>(() =>
    safeStorageRead(() => loadToolFavorites(), DEFAULT_TOOL_FAVORITES),
  );
  const [compareDualAxis, setCompareDualAxis] = useState(
    () => chromePrefs.compareDualAxis ?? true,
  );
  const [watchlistFavorites, setWatchlistFavorites] = useState<string[]>(loadWatchlistFavorites);
  const favoriteSymbol = layout.symbol.symbol;
  const favorite = isWatchlistFavorite(favoriteSymbol, watchlistFavorites);
  useEffect(() => {
    const refresh = () => setWatchlistFavorites(loadWatchlistFavorites());
    window.addEventListener("storage", refresh);
    window.addEventListener("lena-watchlist-favorites", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("lena-watchlist-favorites", refresh);
    };
  }, []);
  const setFavorite = useCallback(
    (next: boolean | ((current: boolean) => boolean)) => {
      const current = loadWatchlistFavorites();
      const active = isWatchlistFavorite(favoriteSymbol, current);
      const desired = typeof next === "function" ? next(active) : next;
      if (desired !== active) {
        setWatchlistFavorites(toggleWatchlistFavorite(favoriteSymbol, current));
        window.dispatchEvent(new Event("lena-watchlist-favorites"));
      }
    },
    [favoriteSymbol],
  );
  const [rightOpen, setRightOpen] = usePersistentState("rightOpen", true);
  const [rightTab, setRightTab] = usePersistentState<RightTab>("rightTab", "watchlist", oneOf<RightTab>(["watchlist", "details", "news", "calendar", "alerts", "hotlist", "ideas", "objecttree"]));
  const [bottomOpen, setBottomOpen] = usePersistentState("bottomOpen", false);
  const [bottomTab, setBottomTab] = usePersistentState<BottomTab>("bottomTab", "data", oneOf<BottomTab>(["notes", "replay", "data"]));
  const [bottomHeight, setBottomHeight] = usePersistentState("bottomHeight", 180, (v) => typeof v === "number" && Number.isFinite(v) ? Math.max(80, Math.min(800, v)) : undefined);
  const [indicators, setIndicators] = usePersistentState<ActiveIndicator[]>("indicators", [
    { id: "vol", name: "Volume", pane: "separate", visible: true },
    { id: "ema21", name: "EMA 21", pane: "overlay", visible: true, period: 21 },
    { id: "ema55", name: "EMA 55", pane: "overlay", visible: true, period: 55 },
  ], (v) => Array.isArray(v) ? v.filter((i): i is ActiveIndicator =>
    !!i && typeof i === "object" && typeof i.id === "string" && typeof i.name === "string" &&
    (i.pane === "overlay" || i.pane === "separate")) : undefined);
  const [ohlc, setOhlc] = useState<Ohlc>({ o: 0, h: 0, l: 0, c: 0, v: 0, chg: 0 });
  const [live, setLive] = usePersistentState("live", true);
  const [session, setSession] = usePersistentState<"regular" | "extended">("session", "regular", oneOf(["regular", "extended"] as const));

  const drawingsState = useDeskDrawings(setTool);
  const compareState = useDeskCompare({
    mainSymbol: layout.symbol.symbol,
    setPctScale,
    setLogScale,
  });
  const alertsState = useDeskAlerts({
    mainSymbol: layout.symbol.symbol,
    setRightTab,
    setRightOpen,
  });
  const replaySeriesKey = `${layout.symbol.symbol}|${interval}|${csvLabel ?? ""}`;
  const replayState = useDeskReplay(replaySeriesKey);

  const prefsMountedRef = useRef(false);
  useEffect(() => {
    if (!prefsMountedRef.current) {
      prefsMountedRef.current = true;
      return;
    }
    safeStorageWrite(() => {
      saveStayInDrawing(stayInDrawing);
      saveChartTimezone(chartTimezone);
      saveDeskChromePrefs({
        stayInDrawing,
        compareDualAxis,
        chartTimeZone: chartTimezone,
      });
    });
  }, [stayInDrawing, compareDualAxis, chartTimezone]);

  const favMountedRef = useRef(false);
  useEffect(() => {
    if (!favMountedRef.current) {
      favMountedRef.current = true;
      return;
    }
    safeStorageWrite(() => saveToolFavorites(favoriteTools));
  }, [favoriteTools]);

  const toggleFavoriteTool = useCallback((id: DrawToolId) => {
    setFavoriteTools((cur) => {
      const on = cur.includes(id);
      return on ? cur.filter((x) => x !== id) : [...cur, id].slice(0, TOOL_FAVORITES_MAX);
    });
  }, []);

  const favoriteTool = useCallback(
    (id: DrawToolId) => toggleFavoriteTool(id),
    [toggleFavoriteTool],
  );

  const setToolFavorites = useCallback((ids: DrawToolId[]) => {
    setFavoriteTools(ids.slice(0, TOOL_FAVORITES_MAX));
  }, []);

  const pinnedIntervals = useMemo(() => INTERVALS.filter((i) => i.pin), []);

  const addIndicator = useCallback(
    (rawName: string) => {
      const name = rawName.trim();
      if (!name) return;
      setIndicators((prev) => {
        const existing = prev.find((p) => p.name === name);
        if (existing) {
          if (existing.visible !== false) return prev;
          return prev.map((p) => (p.id === existing.id ? { ...p, visible: true } : p));
        }
        return [...prev, activeIndicatorFromName(name)];
      });
      modals.setShowIndicatorMenu(false);
    },
    [modals.setShowIndicatorMenu],
  );

  const applyIndicatorPreset = useCallback((names: string[]) => {
    setIndicators((prev) => {
      let next = prev;
      for (const rawName of names) {
        const name = rawName.trim();
        if (!name) continue;
        const existing = next.find((p) => p.name === name);
        if (existing) {
          if (existing.visible === false) {
            next = next.map((p) => (p.id === existing.id ? { ...p, visible: true } : p));
          }
        } else {
          next = [...next, activeIndicatorFromName(name)];
        }
      }
      return next;
    });
  }, []);

  const removeIndicator = useCallback((id: string) => {
    setIndicators((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const toggleIndicatorVisible = useCallback((id: string) => {
    setIndicators((prev) =>
      prev.map((x) => (x.id === id ? { ...x, visible: x.visible === false } : x)),
    );
  }, []);

  const updateIndicator = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          ActiveIndicator,
          "period" | "period2" | "signalPeriod" | "stdDev" | "visible" | "source"
        >
      >,
    ) => {
      setIndicators((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    },
    [],
  );

  const reorderIndicators = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    setIndicators((prev) => {
      const from = prev.findIndex((x) => x.id === fromId);
      const to = prev.findIndex((x) => x.id === toId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item!);
      return next;
    });
  }, []);

  const applyCsvBars = useCallback((bars: Bar[], fileName: string) => {
    setCsvBars(bars);
    setCsvLabel(fileName);
  }, []);

  const clearCsvBars = useCallback(() => {
    setCsvBars(null);
    setCsvLabel(null);
  }, []);

  const chartTimeZone = chartTimezone;
  const setChartTimeZone = setChartTimezone;
  const toolFavorites = favoriteTools;
  const { symbolRecent } = layout;

  return {
    ...layout,
    symbolRecent,
    ...modals,
    ...drawingsState,
    ...compareState,
    ...alertsState,
    ...replayState,
    interval,
    setInterval,
    chartStyle,
    setChartStyle,
    tool,
    setTool,
    logScale,
    setLogScale,
    autoScale,
    setAutoScale,
    pctScale,
    setPctScale,
    invertScale,
    setInvertScale,
    magnet,
    setMagnet,
    stayInDrawing,
    setStayInDrawing,
    compareDualAxis,
    setCompareDualAxis,
    chartTimeZone,
    setChartTimeZone,
    chartTimezone,
    setChartTimezone,
    toolFavorites,
    toggleFavoriteTool,
    favoriteTool,
    setToolFavorites,
    favorite,
    setFavorite,
    rightOpen,
    setRightOpen,
    rightTab,
    setRightTab,
    bottomOpen,
    setBottomOpen,
    bottomTab,
    setBottomTab,
    bottomHeight,
    setBottomHeight,
    indicators,
    setIndicators,
    addIndicator,
    applyIndicatorPreset,
    removeIndicator,
    toggleIndicatorVisible,
    updateIndicator,
    reorderIndicators,
    ohlc,
    setOhlc,
    live,
    setLive,
    session,
    setSession,
    mtfOverlay,
    setMtfOverlay,
    csvBars,
    csvLabel,
    applyCsvBars,
    clearCsvBars,
    mockWsRunning,
    setMockWsRunning,
    pinnedIntervals,
    allIntervals: INTERVALS,
    chartStyles: CHART_STYLES,
    barFeed,
    watchlist,
  };
}

export type DeskState = ReturnType<typeof useDeskState>;
