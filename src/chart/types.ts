import type { ChartOptions, DeepPartial, UTCTimestamp } from "./canvasChart";
import type { DrawToolId } from "../data/tools";
import type { Bar } from "../data/ohlc";
import type { ChartStyleId } from "../data/markets";
import type { DeskPaneId, LinkedCrosshair } from "../lib/deskCrosshairLink";

export type TweetReference = {
  authorName: string;
  authorHandle: string;
  text: string;
  url?: string;
};

export type TweetContent = {
  authorName: string;
  authorHandle: string;
  text: string;
  replyTo?: string;
  reply?: TweetReference;
  quote?: TweetReference;
  media?: string[];
  images?: { url: string; alt?: string }[];
};

export type ChartPoint = {
  time: UTCTimestamp;
  price: number;
};

export type ScreenPoint = { x: number; y: number };

export type MagnetMode = "off" | "weak" | "strong";

export type DrawingKind =
  | "trend"
  | "ray"
  | "extended"
  | "horz"
  | "horzRay"
  | "vert"
  | "crossLine"
  | "measure"
  | "vpFixed"
  | "vpAnchored"
  | "anchoredVwap"
  | "arrow"
  | "rect"
  | "rotatedRect"
  | "ellipse"
  | "triangle"
  | "curve"
  | "arc"
  | "doubleCurve"
  | "polyline"
  | "path"
  | "fib"
  | "fibExt"
  | "fibChannel"
  | "fibCircles"
  | "fibSpiral"
  | "fibWedge"
  | "fibSpeedArcs"
  | "fibSpeed"
  | "fibTimezone"
  | "trendAngle"
  | "info"
  | "sineLine"
  | "sector"
  | "highlight"
  | "pitchfork"
  | "pitchfan"
  | "gannFan"
  | "gannBox"
  | "gannSquare"
  | "parallel"
  | "text"
  | "callout"
  | "long"
  | "short"
  | "barsPattern"
  | "forecast"
  | "projection"
  | "ghostFeed"
  | "circle"
  | "trianglePattern"
  | "gannSquareFixed"
  | "tweet";

export type GhostCandle = {
  open: number;
  high: number;
  low: number;
  close: number;
};

export type BarsPatternSnapshot = {
  /** Original open of the first copied candle; drawing anchor sets the translated price. */
  basePrice: number;
  candles: GhostCandle[];
};

export type DrawingLineStyle = "solid" | "dashed" | "dotted";

export type Drawing = {
  id: string;
  kind: DrawingKind;
  a: ChartPoint;
  b: ChartPoint;
  color: string;
  /** Stroke width in CSS px (SVG overlay). */
  strokeWidth?: number;
  /** Stroke dash style. */
  lineStyle?: DrawingLineStyle;
  /** Extend ray/segment past the left anchor. */
  extendLeft?: boolean;
  /** Extend ray/segment past the right anchor. */
  extendRight?: boolean;
  /** Extra vertices for polyline / path (includes anchors when length ≥ 2). */
  points?: ChartPoint[];
  text?: string;
  /** Snapshot of copied candles for the Bars Pattern tool. */
  barsPattern?: BarsPatternSnapshot;
  /** Optional X status URL for tweet pins */
  url?: string;
  /** Independent tweet content; a.time is only its position on the timeline. */
  tweet?: {
    id: string;
    url: string;
    text: string;
    postedAt: number;
    content?: TweetContent;
    note?: string;
    /** Preserve the price-based position of pins created through the paste dialog. */
    priceAnchored?: boolean;
  };
  /** Per-drawing hide (object tree); global hide still wins. */
  hidden?: boolean;
  /** Per-drawing lock; global lock still wins. */
  locked?: boolean;
};

export type IndicatorSource = "close" | "open" | "high" | "low" | "hl2" | "hlc3";

export type ActiveIndicator = {
  id: string;
  name: string;
  pane: "overlay" | "separate";
  /** When false, stays in the list but is not drawn. Default true. */
  visible?: boolean;
  period?: number;
  /** MACD slow, Stochastic %D, etc. */
  period2?: number;
  /** MACD signal line length */
  signalPeriod?: number;
  stdDev?: number;
  /** Price source for period-based calcs (desk inputs modal). */
  source?: IndicatorSource;
};

export type OhlcReadout = {
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  chg: number;
};

export type LenaChartProps = {
  bars: Bar[];
  /** Embedded chart mode: omit the price-scale dock and time-range bar. Default: false. */
  chartOnly?: boolean;
  symbol: string;
  interval: string;
  chartStyle: ChartStyleId;
  indicators: ActiveIndicator[];
  compareSymbols?: string[];
  compareBars?: Bar[][];
  logScale: boolean;
  pctScale: boolean;
  invertScale: boolean;
  autoScale: boolean;
  tool: DrawToolId;
  drawings: Drawing[];
  hideDrawings?: boolean;
  lockDrawings?: boolean;
  stayInDrawing?: boolean;
  magnet?: MagnetMode;
  /** Desk timezone id (`UTC`, `local`, …) for time-axis labels. */
  chartTimeZone?: string;
  compareDualAxis?: boolean;
  /** When set (drawing template), next placement uses this stroke color. */
  placementColor?: string | null;
  selectedDrawingId?: string | null;
  live?: boolean;
  ohlc?: OhlcReadout;
  /** Merge on top of LENA_CHART_DEFAULTS (grid / price / time axis). */
  chartOptions?: DeepPartial<ChartOptions>;
  onOhlc?: (o: OhlcReadout) => void;
  onAddDrawing?: (d: Drawing) => void;
  /** Replace session drawings; pass `undoBase` when ending a move to record one undo step. */
  onReplaceDrawings?: (drawings: Drawing[], meta?: { undoBase?: Drawing[] }) => void;
  onSelectDrawing?: (id: string | null) => void;
  onRemoveDrawing?: (id: string) => void;
  onClearDrawings?: () => void;
  onToolChange?: (tool: DrawToolId) => void;
  onLogScale?: (v: boolean) => void;
  onPctScale?: (v: boolean) => void;
  onInvertScale?: (v: boolean) => void;
  onAutoScale?: (v: boolean) => void;
  onRemoveIndicator?: (id: string) => void;
  onToggleIndicatorVisible?: (id: string) => void;
  onUpdateIndicator?: (
    id: string,
    patch: Partial<
      Pick<ActiveIndicator, "period" | "period2" | "signalPeriod" | "stdDev" | "visible">
    >,
  ) => void;
  onReorderIndicators?: (fromId: string, toId: string) => void;
  onRemoveCompareSymbol?: (symbol: string) => void;
  onReorderCompareSymbols?: (fromSym: string, toSym: string) => void;
  onFitContent?: () => void;
  /** Local bar replay scrubber on the time axis (primary pane). */
  replay?: {
    enabled: boolean;
    hideFuture: boolean;
    cursor: number;
    barCount: number;
    onScrub: (index: number) => void;
  };
  /** Enables saving and restoring the visible time range for this desk chart. */
  persistViewport?: string;
  /** Dual layout: this chart pane id for crosshair linking. */
  paneId?: DeskPaneId;
  linkedCrosshair?: LinkedCrosshair | null;
  onPublishLinkedCrosshair?: (
    source: DeskPaneId,
    time: number | null,
    logical?: number,
    price?: import("../lib/deskCrosshairLink").LinkedCrosshairPrice,
  ) => void;
};

export function newDrawingId() {
  return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

/** Trend-based Fib Extension (TV default set, from anchor C along A→B leg). */
export const FIB_EXTENSION_LEVELS = [
  0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.414, 1.618, 2, 2.618, 3.618, 4.236,
];
