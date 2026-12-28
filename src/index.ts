/**
 * Lena View — public module surface.
 *
 * Chart engine:
 *   import { LenaChart, generateBars, LegendOhlc } from "lena-view";
 *   import "lena-view/styles.css";
 *   import "lena-view/tokens.css"; // optional host theming only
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
  chartPointForPlacement,
  chartToScreen,
  magnetSnapScreen,
  nearestBarByTime,
  nearestOhlcPrice,
  MAGNET_WEAK_PX,
  pointFromClick,
  screenToChart,
  snapToBar,
  timeToLogicalIndex,
  FIB_EXTENSION_LEVELS,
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

export {
  LENA_THEME_TOKENS,
  LENA_CSS_VARS,
} from "./styles/themeTokens";
export type { LenaThemeTokens } from "./styles/themeTokens";

export {
  generateBars,
  intervalToSeconds,
  toHeikinAshi,
  barsForInterval,
  seriesSeed,
} from "./data/ohlc";
export type { Bar, KnownInterval } from "./data/ohlc";
export type { WatchItem, IntervalId, ChartStyleId } from "./data/markets";
export type { DrawToolId, ToolDef } from "./data/tools";

export {
  createDefaultBarFeed,
  createPulseBarFeed,
  createFixtureBarFeed,
  createHttpBarFeed,
  createCachedHttpBarFeed,
  createSyntheticBarFeed,
  defaultBarFeed,
  filterBarsByRange,
  withFixtureFallback,
} from "./feeds";
export { listFixtureKeys } from "./feeds/fixtureLoader";
export type {
  BarFeed,
  BarFeedRequest,
  BarFeedContext,
  BarFeedWithSymbols,
  FeedSymbolMeta,
  RawBarJson,
  FixtureDocument,
  HttpBarFeedOptions,
  HttpFetchLike,
  CachedHttpBarFeedOptions,
  HttpBarFeedCacheEntry,
  HttpBarFeedCachePolicy,
  PulseBarFeedOptions,
  PulseAdapterFactory,
  PulseAdapterOptions,
  PulsePool,
  RecordedHttpLoader,
  RecordedHttpResponse,
  TradeTick,
  TickBarBucket,
  TickBarPushResult,
  CsvParseResult,
  MockWebsocketFeeder,
  MockWebsocketHandlers,
  MockWebsocketOptions,
} from "./feeds";
export {
  feedMetaToWatchItem,
  filterWatchlist,
  getFeedSymbols,
  watchlistFromFeed,
  watchlistToFeedMeta,
  withFeedSymbols,
} from "./feeds";

export {
  anchoredVwap,
  bollinger,
  ema,
  sma,
  typicalPrice,
  vwap,
} from "./lib/indicatorsCore";
export {
  macd,
  rsi,
  stochastic,
  stochasticRsi,
} from "./lib/indicatorsOscCore";
export {
  canTunePeriod,
  defaultPeriod,
  defaultPeriod2,
  defaultSignalPeriod,
  defaultStdDev,
  indicatorParams,
  paramLabel,
} from "./lib/indicatorMeta";
export { fmtCompact, fmtPrice } from "./lib/format";
export { parseTweetPaste, snowflakeToUnixSec, snapUnixToBars } from "./lib/tweetTime";
export { LENA_TOOLS_CATALOG, catalogStats } from "./data/toolsCatalog";
export type { CatalogEntry, WireStatus } from "./data/toolsCatalog";

export { useDeskState } from "./hooks/useDeskState";
export type { DeskState, DeskStateOptions } from "./hooks/useDeskState";

export {
  AboutModal,
  BottomDock,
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
