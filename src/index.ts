/**
 * Lena View — public module surface.
 *
 * Chart engine:
 *   import { LenaChart, generateBars, LegendOhlc } from "lena-view";
 *   import "lena-view/styles.css";
 *
 * Desk chrome (optional):
 *   import { ChartCanvas, LeftToolbar, useDeskState } from "lena-view";
 */
export {
  LenaChart,
  DrawingLayer,
  ContextMenu,
  PriceScaleDock,
  TimeRangeBar,
  TIME_RANGES,
  LENA_CHART_DEFAULTS,
  mergeChartOptions,
  rebuildSeries,
  chartToScreen,
  screenToChart,
  snapToBar,
  pointFromClick,
  timeToLogicalIndex,
  FIB_LEVELS,
  newDrawingId,
  toolToKind,
} from "./chart";

export type {
  ActiveIndicator,
  ChartPoint,
  ContextMenuItem,
  Drawing,
  DrawingKind,
  ExtraSeries,
  LenaChartProps,
  MainSeries,
  OhlcReadout,
  ScreenPoint,
  SeriesBundle,
} from "./chart";

export { generateBars, intervalToSeconds, toHeikinAshi, barsForInterval, seriesSeed } from "./data/ohlc";
export type { Bar } from "./data/ohlc";

export { bollinger, ema, macd, rsi, sma } from "./lib/indicators";
export { canTunePeriod, defaultPeriod, defaultStdDev } from "./lib/indicatorMeta";
export { fmtCompact, fmtPrice } from "./lib/format";
export { parseTweetPaste, snowflakeToUnixSec, snapUnixToBars } from "./lib/tweetTime";
export { TV_TOOLS_CATALOG, catalogStats } from "./data/tvToolsCatalog";
export type { CatalogEntry, WireStatus } from "./data/tvToolsCatalog";

export { useDeskState } from "./hooks/useDeskState";
export type { DeskState, ActiveIndicator as DeskActiveIndicator } from "./hooks/useDeskState";

export {
  AboutModal,
  BottomDock,
  BotFleet,
  ChartCanvas,
  HeaderBar,
  IndicatorLegend,
  IndicatorModal,
  LeftToolbar,
  LegendOhlc,
  RightSidebar,
  SettingsModal,
  StatusBar,
  SymbolSearchModal,
  TopToolbar,
  AlertsPanel,
  CalendarPanel,
  DetailsPanel,
  HotlistPanel,
  IdeasPanel,
  NewsPanel,
  ObjectTreePanel,
  WatchlistPanel,
} from "./components";
