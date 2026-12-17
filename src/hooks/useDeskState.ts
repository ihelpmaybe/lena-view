import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CHART_STYLES,
  INTERVALS,
  type ChartStyleId,
  type IntervalId,
} from "../data/markets";
import type { ActiveIndicator } from "../chart/types";
import type { Bar } from "../data/ohlc";
import { createCsvBarFeed } from "../lib/csvBarFeed";
import { defaultBarFeed } from "../feeds";
import { watchlistFromFeed } from "../feeds/symbolCatalog";
import { activeIndicatorFromName } from "../lib/indicatorPresets";
import type { DrawToolId } from "../data/tools";
import { loadDeskChromePrefs, saveDeskChromePrefs } from "../lib/deskChromePrefs";
import { loadToolFavorites, saveToolFavorites } from "../lib/toolFavorites";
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
  const [csvBars, setCsvBars] = useState<Bar[] | null>(null);
  const [csvLabel, setCsvLabel] = useState<string | null>(null);
  const [mtfOverlay, setMtfOverlay] = useState(false);
  const [mockWsRunning, setMockWsRunning] = useState(false);

  const barFeed = useMemo(() => {
    if (csvBars?.length) return createCsvBarFeed(csvBars);
    return options?.barFeed ?? defaultBarFeed;
  }, [csvBars, options?.barFeed]);
  const watchlist = useMemo(() => watchlistFromFeed(barFeed), [barFeed]);

  const modals = useDeskModals();
  const layout = useDeskLayout({
    watchlist,
    setShowSymbolSearch: modals.setShowSymbolSearch,
    setShowLayoutMenu: modals.setShowLayoutMenu,
  });

  const [interval, setInterval] = useState<IntervalId>("1H");
  const [chartStyle, setChartStyle] = useState<ChartStyleId>("candles");
  const [tool, setTool] = useState<DrawToolId>("cursor");
  const [logScale, setLogScale] = useState(true);
  const [autoScale, setAutoScale] = useState(true);
  const [pctScale, setPctScale] = useState(false);
  const [invertScale, setInvertScale] = useState(false);
  const [magnet, setMagnet] = useState<"off" | "weak" | "strong">("weak");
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
  const [favorite, setFavorite] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<RightTab>("watchlist");
  const [bottomOpen, setBottomOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomTab>("data");
  const [bottomHeight, setBottomHeight] = useState(180);
  const [indicators, setIndicators] = useState<ActiveIndicator[]>([
    { id: "vol", name: "Volume", pane: "separate", visible: true },
    { id: "ema21", name: "EMA 21", pane: "overlay", visible: true, period: 21 },
    { id: "ema55", name: "EMA 55", pane: "overlay", visible: true, period: 55 },
  ]);
  const [ohlc, setOhlc] = useState<Ohlc>({ o: 0, h: 0, l: 0, c: 0, v: 0, chg: 0 });
  const [live, setLive] = useState(true);
  const [session, setSession] = useState<"regular" | "extended">("regular");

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
  const replayState = useDeskReplay();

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
    (name: string) => {
      setIndicators((prev) => [
        ...prev.filter((p) => p.name !== name),
        activeIndicatorFromName(name),
      ]);
      modals.setShowIndicatorMenu(false);
    },
    [modals.setShowIndicatorMenu],
  );

  const applyIndicatorPreset = useCallback((names: string[]) => {
    setIndicators((prev) => {
      let next = [...prev];
      for (const name of names) {
        next = [...next.filter((p) => p.name !== name), activeIndicatorFromName(name)];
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
