import type { ChartOptions, DeepPartial, UTCTimestamp } from "lightweight-charts";
import type { DrawToolId } from "../data/tools";
import type { Bar } from "../data/ohlc";
import type { ChartStyleId } from "../data/markets";

export type ChartPoint = {
  time: UTCTimestamp;
  price: number;
};

export type ScreenPoint = { x: number; y: number };

export type DrawingKind =
  | "trend"
  | "ray"
  | "horz"
  | "vert"
  | "measure"
  | "arrow"
  | "rect"
  | "ellipse"
  | "triangle"
  | "fib"
  | "parallel"
  | "text"
  | "long"
  | "short"
  | "tweet";

export type Drawing = {
  id: string;
  kind: DrawingKind;
  a: ChartPoint;
  b: ChartPoint;
  color: string;
  text?: string;
  /** Optional X status URL for tweet pins */
  url?: string;
};

export type ActiveIndicator = {
  id: string;
  name: string;
  pane: "overlay" | "separate";
  /** When false, stays in the list but is not drawn. Default true. */
  visible?: boolean;
  period?: number;
  stdDev?: number;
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
  magnet?: "off" | "weak" | "strong";
  selectedDrawingId?: string | null;
  live?: boolean;
  ohlc?: OhlcReadout;
  /** Merge on top of LENA_CHART_DEFAULTS (grid / price / time axis). */
  chartOptions?: DeepPartial<ChartOptions>;
  onOhlc?: (o: OhlcReadout) => void;
  onAddDrawing?: (d: Drawing) => void;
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
    patch: Partial<Pick<ActiveIndicator, "period" | "stdDev" | "visible">>,
  ) => void;
  onFitContent?: () => void;
};

export function newDrawingId() {
  return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
