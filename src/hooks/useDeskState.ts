import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CHART_STYLES,
  INTERVALS,
  WATCHLIST,
  type ChartStyleId,
  type IntervalId,
  type WatchItem,
} from "../data/markets";
import type { ActiveIndicator, Drawing } from "../chart/types";
import type { Bar } from "../data/ohlc";
import { createCsvBarFeed } from "../lib/csvBarFeed";
import { defaultBarFeed, type BarFeed } from "../feeds";
import { watchlistFromFeed } from "../feeds/symbolCatalog";
import { activeIndicatorFromName } from "../lib/indicatorPresets";
import type { DrawToolId } from "../data/tools";
import {
  DRAWING_UNDO_MAX,
  recordDrawingUndoBase,
  snapshotDrawings,
} from "../lib/drawingUndoStack";
import {
  copyDrawingsToClipboard,
  pasteDrawingsFromClipboard,
  remappedDrawingPaste,
} from "../lib/drawingClipboard";
import {
  appendAlertLog,
  clearAlertLog,
  loadAlertLog,
  type AlertLogEntry,
} from "../lib/alertLog";
import { loadDeskAlerts, saveDeskAlerts, type DeskAlert } from "../lib/alerts";
import type { DeskPaneId, LinkedCrosshair } from "../lib/deskCrosshairLink";
import { saveCompareOrder, sortCompareSymbols } from "../lib/compareOrder";
import type { DrawingTemplate } from "../lib/drawingTemplates";
import { toolIdForDrawingKind } from "../lib/drawingTemplates";
import type { DrawingKind } from "../chart/types";
import { loadDeskChromePrefs, saveDeskChromePrefs } from "../lib/deskChromePrefs";
import { loadSymbolRecent, pushSymbolRecent } from "../lib/symbolRecent";
import {
  loadToolFavorites,
  saveToolFavorites,
  toggleToolFavorite,
} from "../lib/toolFavorites";
import {
  type ChartTimezone,
  loadChartTimezone,
  loadStayInDrawing,
  saveChartTimezone,
  saveStayInDrawing,
} from "../lib/deskPrefs";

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

function watchlistSymbolAt(list: WatchItem[], index: number, fallback: WatchItem): WatchItem {
  if (list[index]) return list[index]!;
  if (list.length) return list[index % list.length]!;
  return fallback;
}

function distinctPaneSymbol(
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

export type Ohlc = { o: number; h: number; l: number; c: number; v: number; chg: number };

export function useDeskState(options?: DeskStateOptions) {
  const chromePrefs = useMemo(() => loadDeskChromePrefs(), []);
  const [csvBars, setCsvBars] = useState<Bar[] | null>(null);
  const [csvLabel, setCsvLabel] = useState<string | null>(null);
  const [mtfOverlay, setMtfOverlay] = useState(false);
  const [showGoToDate, setShowGoToDate] = useState(false);
  const [alertLog, setAlertLog] = useState<AlertLogEntry[]>(() => loadAlertLog());
  const [mockWsRunning, setMockWsRunning] = useState(false);

  const barFeed = useMemo(() => {
    if (csvBars?.length) return createCsvBarFeed(csvBars);
    return options?.barFeed ?? defaultBarFeed;
  }, [csvBars, options?.barFeed]);
  const watchlist = useMemo(() => watchlistFromFeed(barFeed), [barFeed]);
  const [symbol, setSymbol] = useState<WatchItem>(() => watchlist[0] ?? WATCHLIST[0]);
  const [interval, setInterval] = useState<IntervalId>("1H");
  const [chartStyle, setChartStyle] = useState<ChartStyleId>("candles");
  const [tool, setTool] = useState<DrawToolId>("cursor");
  const [logScale, setLogScale] = useState(true);
  const [autoScale, setAutoScale] = useState(true);
  const [pctScale, setPctScale] = useState(false);
  const [invertScale, setInvertScale] = useState(false);
  const [magnet, setMagnet] = useState<"off" | "weak" | "strong">("weak");
  const [stayInDrawing, setStayInDrawingInner] = useState(
    () => chromePrefs.stayInDrawing ?? loadStayInDrawing(),
  );
  const [chartTimezone, setChartTimezoneInner] = useState<ChartTimezone>(() => {
    const saved = chromePrefs.chartTimeZone;
    if (saved && typeof saved === "string") return saved as ChartTimezone;
    return loadChartTimezone();
  });
  const [favoriteTools, setFavoriteTools] = useState<DrawToolId[]>(() => loadToolFavorites());
  const [compareDualAxis, setCompareDualAxis] = useState(
    () => chromePrefs.compareDualAxis ?? true,
  );
  const [symbolRecent, setSymbolRecent] = useState(() => loadSymbolRecent());
  const [lockDrawings, setLockDrawings] = useState(false);
  const [hideDrawings, setHideDrawings] = useState(false);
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
  const [compare, setCompareRaw] = useState<string[]>([]);
  const [placementColor, setPlacementColor] = useState<string | null>(null);
  const [showComparePicker, setShowComparePicker] = useState(false);
  const [chartLayout, setChartLayout] = useState<ChartLayout>("single");
  const [pane2Symbol, setPane2Symbol] = useState<WatchItem>(
    () => watchlist[1] ?? watchlist[0] ?? WATCHLIST[1] ?? WATCHLIST[0],
  );
  const [pane3Symbol, setPane3Symbol] = useState<WatchItem>(
    () => watchlist[2] ?? watchlist[1] ?? watchlist[0] ?? WATCHLIST[2] ?? WATCHLIST[0],
  );
  const [pane4Symbol, setPane4Symbol] = useState<WatchItem>(
    () => watchlist[3] ?? watchlist[2] ?? watchlist[0] ?? WATCHLIST[3] ?? WATCHLIST[0],
  );
  const [symbolPickTarget, setSymbolPickTarget] = useState<SymbolPickTarget>("main");
  const [showLayoutMenu, setShowLayoutMenu] = useState(false);
  const [layoutName, setLayoutName] = useState("Untitled");
  const [linkedCrosshair, setLinkedCrosshair] = useState<LinkedCrosshair | null>(null);
  const [showSymbolSearch, setShowSymbolSearch] = useState(false);
  const [showIntervalMenu, setShowIntervalMenu] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showIndicatorMenu, setShowIndicatorMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showTweetPaste, setShowTweetPaste] = useState(false);
  const [showToolsCatalog, setShowToolsCatalog] = useState(false);
  const [showHotkeyCheatSheet, setShowHotkeyCheatSheet] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  /** Narrow viewports: left drawing rail is an overlay; chart keeps full width. */
  const [mobileLeftRailOpen, setMobileLeftRailOpen] = useState(false);
  const [ohlc, setOhlc] = useState<Ohlc>({ o: 0, h: 0, l: 0, c: 0, v: 0, chg: 0 });
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [undo, setUndo] = useState<Drawing[][]>([]);
  const [redo, setRedo] = useState<Drawing[][]>([]);
  const [selectedDrawing, setSelectedDrawing] = useState<string | null>(null);
  const [live, setLive] = useState(true);
  const [session, setSession] = useState<"regular" | "extended">("regular");
  const [alerts, setAlerts] = useState<DeskAlert[]>(() => loadDeskAlerts());
  const [replayBarCount, setReplayBarCount] = useState(0);
  const [replay, setReplay] = useState<ReplayState>(DEFAULT_REPLAY);

  const setStayInDrawing = useCallback((next: boolean | ((v: boolean) => boolean)) => {
    setStayInDrawingInner((prev: boolean) => {
      const value = typeof next === "function" ? next(prev) : next;
      saveStayInDrawing(value);
      return value;
    });
  }, []);

  const setChartTimezone = useCallback((tz: ChartTimezone) => {
    setChartTimezoneInner(tz);
    saveChartTimezone(tz);
  }, []);

  const toggleFavoriteTool = useCallback((id: DrawToolId) => {
    setFavoriteTools((cur: DrawToolId[]) => toggleToolFavorite(id, cur));
  }, []);

  const favoriteTool = useCallback(
    (id: DrawToolId) => toggleFavoriteTool(id),
    [toggleFavoriteTool],
  );

  useEffect(() => {
    saveDeskChromePrefs({
      stayInDrawing,
      compareDualAxis,
      chartTimeZone: chartTimezone,
    });
  }, [stayInDrawing, compareDualAxis, chartTimezone]);

  const patchReplay = useCallback((patch: Partial<ReplayState>) => {
    setReplay((r) => ({ ...r, ...patch }));
  }, []);

  const enableReplay = useCallback(() => {
    setReplay((r) => {
      if (r.enabled) return r;
      const start = replayBarCount > 4 ? Math.floor(replayBarCount * 0.25) : 0;
      return { ...r, enabled: true, playing: false, cursor: start };
    });
  }, [replayBarCount]);

  const replayStep = useCallback(
    (delta: number) => {
      setReplay((r) => {
        if (!replayBarCount) return r;
        const next = Math.min(replayBarCount - 1, Math.max(0, r.cursor + delta));
        return { ...r, enabled: true, playing: false, cursor: next };
      });
    },
    [replayBarCount],
  );

  const replayTogglePlay = useCallback(() => {
    setReplay((r) => {
      if (!replayBarCount) return r;
      const enabled = true;
      if (r.playing) return { ...r, enabled, playing: false };
      const cursor =
        r.cursor >= replayBarCount - 1 ? Math.max(0, Math.floor(replayBarCount * 0.25)) : r.cursor;
      return { ...r, enabled, playing: true, cursor };
    });
  }, [replayBarCount]);

  const replayExit = useCallback(() => {
    setReplay({ ...DEFAULT_REPLAY, cursor: replayBarCount > 0 ? replayBarCount - 1 : 0 });
  }, [replayBarCount]);

  const pinnedIntervals = useMemo(() => INTERVALS.filter((i) => i.pin), []);

  const closeMenus = useCallback(() => {
    setShowIntervalMenu(false);
    setShowStyleMenu(false);
  }, []);

  const commitDrawings = useCallback((buildNext: (current: Drawing[]) => Drawing[]) => {
    setDrawings((current) => {
      setUndo((u) => [
        ...u.slice(-(DRAWING_UNDO_MAX - 1)),
        snapshotDrawings(current),
      ]);
      setRedo([]);
      return snapshotDrawings(buildNext(current));
    });
  }, []);

  const addDrawing = useCallback(
    (d: Drawing) => {
      commitDrawings((current) => [...current, d]);
      setSelectedDrawing(d.id);
      setPlacementColor(null);
    },
    [commitDrawings],
  );

  const clearDrawings = useCallback(() => {
    setDrawings((current) => {
      if (!current.length) return current;
      setUndo((u) => [
        ...u.slice(-(DRAWING_UNDO_MAX - 1)),
        snapshotDrawings(current),
      ]);
      setRedo([]);
      return [];
    });
    setSelectedDrawing(null);
  }, []);

  const removeDrawing = useCallback(
    (id: string) => {
      commitDrawings((current) => current.filter((d) => d.id !== id));
      if (selectedDrawing === id) setSelectedDrawing(null);
    },
    [commitDrawings, selectedDrawing],
  );

  const updateDrawing = useCallback(
    (id: string, patch: Partial<Drawing>) => {
      commitDrawings((current) =>
        current.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      );
    },
    [commitDrawings],
  );

  const replaceDrawings = useCallback(
    (next: Drawing[], meta?: { undoBase?: Drawing[] }) => {
      if (meta?.undoBase) {
        setUndo((u) => recordDrawingUndoBase({ undo: u, redo: [] }, meta.undoBase!).undo);
        setRedo([]);
        setDrawings(snapshotDrawings(next));
        return;
      }
      setDrawings(next);
    },
    [],
  );

  const undoDraw = useCallback(() => {
    setUndo((u) => {
      if (!u.length) return u;
      const prev = u[u.length - 1]!;
      setDrawings((current) => {
        setRedo((r) => [...r, snapshotDrawings(current)]);
        return snapshotDrawings(prev);
      });
      return u.slice(0, -1);
    });
  }, []);

  const redoDraw = useCallback(() => {
    setRedo((r) => {
      if (!r.length) return r;
      const next = r[r.length - 1]!;
      setDrawings((current) => {
        setUndo((u) => [...u, snapshotDrawings(current)]);
        return snapshotDrawings(next);
      });
      return r.slice(0, -1);
    });
  }, []);

  const addIndicator = useCallback((name: string) => {
    setIndicators((prev) => [
      ...prev.filter((p) => p.name !== name),
      activeIndicatorFromName(name),
    ]);
    setShowIndicatorMenu(false);
  }, []);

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


  
  const applyDrawingTemplate = useCallback((tpl: DrawingTemplate) => {
    setPlacementColor(tpl.color);
    setTool(toolIdForDrawingKind(tpl.kind) as DrawToolId);
  }, []);

  const exportDrawingsClipboard = useCallback(async () => {
    await copyDrawingsToClipboard(drawings);
  }, [drawings]);
const importDrawingsClipboard = useCallback(async () => {
    const incoming = await pasteDrawingsFromClipboard();
    const ids = new Set(drawings.map((d) => d.id));
    const next = remappedDrawingPaste(incoming, ids);
    if (!next.length) return;
    commitDrawings((current) => [...current, ...next]);
  }, [commitDrawings, drawings]);

  const applyCsvBars = useCallback((bars: Bar[], fileName: string) => {
    setCsvBars(bars);
    setCsvLabel(fileName);
  }, []);

  const clearCsvBars = useCallback(() => {
    setCsvBars(null);
    setCsvLabel(null);
  }, []);

  const addPriceLineAlert = useCallback(
    (level: number) => {
      const id = `price_drag_${Date.now().toString(36)}`;
      const row: DeskAlert = {
        id,
        symbol: symbol.symbol,
        kind: "price_cross",
        title: "Price line",
        status: "watching",
        enabled: true,
        line: `Cross ${level.toPrecision(6)}`,
        details: "Created by dragging the price scale strip. Local tab only.",
        rule: { type: "price_cross_above", level },
      };
      setAlerts((prev) => {
        const next = [row, ...prev];
        saveDeskAlerts(next);
        return next;
      });
      setRightTab("alerts");
      setRightOpen(true);
    },
    [symbol.symbol],
  );

  const pushAlertLog = useCallback((entry: Omit<AlertLogEntry, "id" | "at"> & { at?: string }) => {
    setAlertLog(appendAlertLog(entry));
  }, []);

  const wipeAlertLog = useCallback(() => {
    setAlertLog(clearAlertLog());
  }, []);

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

  const pickSymbol = useCallback((item: WatchItem) => {
    setSymbolRecent(pushSymbolRecent(item.symbol));
    if (symbolPickTarget === "pane2") setPane2Symbol(item);
    else if (symbolPickTarget === "pane3") setPane3Symbol(item);
    else if (symbolPickTarget === "pane4") setPane4Symbol(item);
    else setSymbol(item);
    setSymbolPickTarget("main");
    setShowSymbolSearch(false);
  }, [symbolPickTarget]);

  const openSymbolSearch = useCallback((target: SymbolPickTarget = "main") => {
    setSymbolPickTarget(target);
    setShowSymbolSearch(true);
  }, []);

  const defaultPane2 = useCallback(() => {
    const alt = watchlist.find((w) => w.symbol !== symbol.symbol);
    return alt ?? watchlist[0] ?? symbol;
  }, [watchlist, symbol]);

  const publishLinkedCrosshair = useCallback(
    (source: DeskPaneId, time: number | null, logical?: number) => {
      if (time == null) {
        setLinkedCrosshair(null);
        return;
      }
      setLinkedCrosshair((prev) => {
        if (prev?.source === source && prev.time === time && prev.logical === logical) return prev;
        return { source, time: time as LinkedCrosshair["time"], logical };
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
        setPane2Symbol((p) =>
          p.symbol === symbol.symbol ? defaultPane2() : p,
        );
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
      }
    },
    [defaultPane2, symbol.symbol, watchlist],
  );

  const commitCompare = useCallback(
    (build: (prev: string[]) => string[]) => {
      setCompareRaw((prev) => {
        const next = sortCompareSymbols(symbol.symbol, build(prev));
        saveCompareOrder(symbol.symbol, next);
        return next;
      });
    },
    [symbol.symbol],
  );

  const toggleCompareSymbol = useCallback(
    (sym: string) => {
      if (sym === symbol.symbol) return;
      commitCompare((prev) => {
        const on = prev.includes(sym);
        const next = on ? prev.filter((x) => x !== sym) : [...prev, sym];
        if (!on && next.length > 0) {
          setPctScale(true);
          setLogScale(false);
        }
        return next;
      });
    },
    [commitCompare, symbol.symbol],
  );

  const removeCompareSymbol = useCallback(
    (sym: string) => {
      commitCompare((prev) => prev.filter((x) => x !== sym));
    },
    [commitCompare],
  );

  const addCompareSymbol = useCallback(
    (sym: string) => {
      if (sym === symbol.symbol) return;
      commitCompare((prev) => {
        if (prev.includes(sym)) return prev;
        setPctScale(true);
        setLogScale(false);
        return [...prev, sym];
      });
    },
    [commitCompare, symbol.symbol],
  );

  const reorderCompareSymbols = useCallback(
    (fromSym: string, toSym: string) => {
      if (fromSym === toSym) return;
      commitCompare((prev) => {
        const from = prev.indexOf(fromSym);
        const to = prev.indexOf(toSym);
        if (from < 0 || to < 0) return prev;
        const next = [...prev];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item!);
        return next;
      });
    },
    [commitCompare],
  );

  const toggleDrawingHidden = useCallback(
    (id: string) => {
      commitDrawings((current) =>
        current.map((d) => (d.id === id ? { ...d, hidden: !d.hidden } : d)),
      );
    },
    [commitDrawings],
  );

  const toggleDrawingLocked = useCallback(
    (id: string) => {
      commitDrawings((current) =>
        current.map((d) => (d.id === id ? { ...d, locked: !d.locked } : d)),
      );
    },
    [commitDrawings],
  );

  const setDrawingKindHidden = useCallback(
    (kind: DrawingKind, hidden: boolean) => {
      commitDrawings((current) =>
        current.map((d) => (d.kind === kind ? { ...d, hidden } : d)),
      );
    },
    [commitDrawings],
  );

  const setDrawingKindLocked = useCallback(
    (kind: DrawingKind, locked: boolean) => {
      commitDrawings((current) =>
        current.map((d) => (d.kind === kind ? { ...d, locked } : d)),
      );
    },
    [commitDrawings],
  );

  const setAllDrawingsLocked = useCallback(
    (locked: boolean) => {
      setLockDrawings(locked);
      commitDrawings((current) =>
        current.length ? current.map((d) => ({ ...d, locked })) : current,
      );
    },
    [commitDrawings],
  );

  const chartTimeZone = chartTimezone;
  const setChartTimeZone = setChartTimezone;
  const showHotkeyHelp = showHotkeyCheatSheet;
  const setShowHotkeyHelp = setShowHotkeyCheatSheet;
  const toolFavorites = favoriteTools;
  const setToolFavorites = useCallback((ids: DrawToolId[]) => {
    setFavoriteTools(saveToolFavorites(ids));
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
    showHotkeyHelp,
    setShowHotkeyHelp,
    symbolRecent,
    lockDrawings,
    setLockDrawings,
    setAllDrawingsLocked,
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
    applyIndicatorPreset,
    removeIndicator,
    toggleIndicatorVisible,
    updateIndicator,
    reorderIndicators,
    compare,
    setCompare: (next: string[]) => commitCompare(() => next),
    toggleCompareSymbol,
    removeCompareSymbol,
    addCompareSymbol,
    reorderCompareSymbols,
    placementColor,
    setPlacementColor,
    applyDrawingTemplate,
    showComparePicker,
    setShowComparePicker,
    chartLayout,
    setChartLayout: setChartLayoutMode,
    pane2Symbol,
    setPane2Symbol,
    pane3Symbol,
    setPane3Symbol,
    pane4Symbol,
    setPane4Symbol,
    symbolPickTarget,
    openSymbolSearch,
    showLayoutMenu,
    setShowLayoutMenu,
    layoutName,
    setLayoutName,
    linkedCrosshair,
    publishLinkedCrosshair,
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
    showGoToDate,
    setShowGoToDate,
    showHotkeyCheatSheet,
    setShowHotkeyCheatSheet,
    fullscreen,
    setFullscreen,
    mobileLeftRailOpen,
    setMobileLeftRailOpen,
    ohlc,
    setOhlc,
    drawings,
    addDrawing,
    clearDrawings,
    removeDrawing,
    replaceDrawings,
    updateDrawing,
    exportDrawingsClipboard,
    importDrawingsClipboard,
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
    alerts,
    setAlerts,
    addPriceLineAlert,
    alertLog,
    pushAlertLog,
    wipeAlertLog,
    mtfOverlay,
    setMtfOverlay,
    csvBars,
    csvLabel,
    applyCsvBars,
    clearCsvBars,
    mockWsRunning,
    setMockWsRunning,
    replay,
    setReplay,
    patchReplay,
    enableReplay,
    replayStep,
    replayTogglePlay,
    replayExit,
    replayBarCount,
    setReplayBarCount,
    closeMenus,
    pinnedIntervals,
    allIntervals: INTERVALS,
    chartStyles: CHART_STYLES,
    barFeed,
    watchlist,
    drawCount: drawings.length,
    toggleDrawingHidden,
    toggleDrawingLocked,
    setDrawingKindHidden,
    setDrawingKindLocked,
  };
}

export type DeskState = ReturnType<typeof useDeskState>;


