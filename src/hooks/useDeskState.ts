import { useCallback, useMemo, useState } from "react";
import {
  CHART_STYLES,
  INTERVALS,
  WATCHLIST,
  type ChartStyleId,
  type IntervalId,
  type WatchItem,
} from "../data/markets";
import type { Drawing } from "../chart/types";
import type { DrawToolId } from "../data/tools";

export type RightTab =
  | "watchlist"
  | "details"
  | "news"
  | "calendar"
  | "alerts"
  | "hotlist"
  | "ideas"
  | "objecttree"
  | "bots";

export type BottomTab = "notes" | "replay" | "data";

export type ActiveIndicator = {
  id: string;
  name: string;
  pane: "overlay" | "separate";
  visible?: boolean;
  period?: number;
  stdDev?: number;
};

export type Ohlc = { o: number; h: number; l: number; c: number; v: number; chg: number };

export function useDeskState() {
  const [symbol, setSymbol] = useState<WatchItem>(WATCHLIST[0]);
  const [interval, setInterval] = useState<IntervalId>("1H");
  const [chartStyle, setChartStyle] = useState<ChartStyleId>("candles");
  const [tool, setTool] = useState<DrawToolId>("cursor");
  const [logScale, setLogScale] = useState(true);
  const [autoScale, setAutoScale] = useState(true);
  const [pctScale, setPctScale] = useState(false);
  const [invertScale, setInvertScale] = useState(false);
  const [magnet, setMagnet] = useState<"off" | "weak" | "strong">("weak");
  const [stayInDrawing, setStayInDrawing] = useState(false);
  const [lockDrawings, setLockDrawings] = useState(false);
  const [hideDrawings, setHideDrawings] = useState(false);
  const [favorite, setFavorite] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<RightTab>("bots");
  const [bottomOpen, setBottomOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomTab>("data");
  const [bottomHeight, setBottomHeight] = useState(180);
  const [indicators, setIndicators] = useState<ActiveIndicator[]>([
    { id: "vol", name: "Volume", pane: "separate", visible: true },
    { id: "ema21", name: "EMA 21", pane: "overlay", visible: true, period: 21 },
    { id: "ema55", name: "EMA 55", pane: "overlay", visible: true, period: 55 },
  ]);
  const [compare, setCompare] = useState<string[]>([]);
  const [layoutName, setLayoutName] = useState("Untitled");
  const [showSymbolSearch, setShowSymbolSearch] = useState(false);
  const [showIntervalMenu, setShowIntervalMenu] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showIndicatorMenu, setShowIndicatorMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showTweetPaste, setShowTweetPaste] = useState(false);
  const [showToolsCatalog, setShowToolsCatalog] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [ohlc, setOhlc] = useState<Ohlc>({ o: 0, h: 0, l: 0, c: 0, v: 0, chg: 0 });
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [undo, setUndo] = useState<Drawing[][]>([]);
  const [redo, setRedo] = useState<Drawing[][]>([]);
  const [selectedDrawing, setSelectedDrawing] = useState<string | null>(null);
  const [live, setLive] = useState(true);
  const [session, setSession] = useState<"regular" | "extended">("regular");

  const pinnedIntervals = useMemo(() => INTERVALS.filter((i) => i.pin), []);

  const closeMenus = useCallback(() => {
    setShowIntervalMenu(false);
    setShowStyleMenu(false);
  }, []);

  const pushHistory = useCallback((next: Drawing[]) => {
    setUndo((u) => [...u.slice(-40), drawings]);
    setRedo([]);
    setDrawings(next);
  }, [drawings]);

  const addDrawing = useCallback(
    (d: Drawing) => {
      pushHistory([...drawings, d]);
      setSelectedDrawing(d.id);
    },
    [drawings, pushHistory],
  );

  const clearDrawings = useCallback(() => {
    if (!drawings.length) return;
    pushHistory([]);
    setSelectedDrawing(null);
  }, [drawings, pushHistory]);

  const removeDrawing = useCallback(
    (id: string) => {
      pushHistory(drawings.filter((d) => d.id !== id));
      if (selectedDrawing === id) setSelectedDrawing(null);
    },
    [drawings, pushHistory, selectedDrawing],
  );

  const undoDraw = useCallback(() => {
    setUndo((u) => {
      if (!u.length) return u;
      const prev = u[u.length - 1];
      setRedo((r) => [...r, drawings]);
      setDrawings(prev);
      return u.slice(0, -1);
    });
  }, [drawings]);

  const redoDraw = useCallback(() => {
    setRedo((r) => {
      if (!r.length) return r;
      const next = r[r.length - 1];
      setUndo((u) => [...u, drawings]);
      setDrawings(next);
      return r.slice(0, -1);
    });
  }, [drawings]);

  const addIndicator = useCallback((name: string) => {
    const pane =
      /RSI|MACD|Stochastic|Volume|ATR|ADX|CCI|OBV|MFI|Awesome|Williams/i.test(name)
        ? "separate"
        : "overlay";
    const periodMatch = Number(name.match(/\d+/)?.[0]);
    const period =
      periodMatch > 0
        ? periodMatch
        : /rsi/i.test(name)
          ? 14
          : /macd/i.test(name)
            ? 12
            : /bollinger/i.test(name)
              ? 20
              : /moving average|sma|ema|wma|hull|vwma|\bma\b|atr|cci|mfi|stochastic/i.test(name)
                ? 14
                : undefined;
    setIndicators((prev) => [
      ...prev.filter((p) => p.name !== name),
      {
        id: `${name}-${Date.now()}`,
        name,
        pane,
        visible: true,
        period,
        stdDev: /bollinger/i.test(name) ? 2 : undefined,
      },
    ]);
    setShowIndicatorMenu(false);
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
      patch: Partial<Pick<ActiveIndicator, "period" | "stdDev" | "visible">>,
    ) => {
      setIndicators((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    },
    [],
  );

  const pickSymbol = useCallback((item: WatchItem) => {
    setSymbol(item);
    setShowSymbolSearch(false);
  }, []);

  return {
    symbol,
    setSymbol,
    pickSymbol,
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
    lockDrawings,
    setLockDrawings,
    hideDrawings,
    setHideDrawings,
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
    removeIndicator,
    toggleIndicatorVisible,
    updateIndicator,
    compare,
    setCompare,
    layoutName,
    setLayoutName,
    showSymbolSearch,
    setShowSymbolSearch,
    showIntervalMenu,
    setShowIntervalMenu,
    showStyleMenu,
    setShowStyleMenu,
    showIndicatorMenu,
    setShowIndicatorMenu,
    showSettings,
    setShowSettings,
    showAbout,
    setShowAbout,
    showTweetPaste,
    setShowTweetPaste,
    showToolsCatalog,
    setShowToolsCatalog,
    fullscreen,
    setFullscreen,
    ohlc,
    setOhlc,
    drawings,
    addDrawing,
    clearDrawings,
    removeDrawing,
    undoDraw,
    redoDraw,
    canUndo: undo.length > 0,
    canRedo: redo.length > 0,
    selectedDrawing,
    setSelectedDrawing,
    live,
    setLive,
    session,
    setSession,
    closeMenus,
    pinnedIntervals,
    allIntervals: INTERVALS,
    chartStyles: CHART_STYLES,
    watchlist: WATCHLIST,
    drawCount: drawings.length,
  };
}

export type DeskState = ReturnType<typeof useDeskState>;
