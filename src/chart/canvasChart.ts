/**
 * In-house HTML canvas chart renderer.
 * Ported and extended from crypto-tweet-chart/src/chart/PriceChart.tsx.
 * See PROVENANCE.md.
 */
import {
  clampView, indexToX, lowerBound, priceTicks, xToIndex, zoomView,
  type ViewRange,
} from "./canvasCoords.ts";
import { registerChartConverter, registerChartNavigator, registerChartTimeLocator, registerChartTimeNavigator } from "./chartRegistry.ts";
import { buildPriceChart, isPriceChartStyle, type CustomChartStyle, type PriceChartData } from "./priceBasedCharts.ts";
import { buildCompressedLayout, compressedIndexToX, compressedXToIndex, type CompressedLayout } from "./priceChartLayout.ts";
import { drawPriceChart } from "./priceChartDraw.ts";

export type UTCTimestamp = number;
export type Logical = number;
export type Coordinate = number;
export type BusinessDay = { year: number; month: number; day: number };
export type Time = UTCTimestamp | BusinessDay | string;
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends (...args: never[]) => unknown
    ? T[P]
    : T[P] extends object
      ? DeepPartial<T[P]>
      : T[P];
};

export const ColorType = { Solid: "solid", VerticalGradient: "gradient" } as const;
export const CrosshairMode = { Normal: 0, Magnet: 1, Hidden: 2 } as const;
export const PriceScaleMode: { Normal: number; Logarithmic: number; Percentage: number; IndexTo100: number } =
  { Normal: 0, Logarithmic: 1, Percentage: 2, IndexTo100: 3 };
export const LineType = { Simple: 0, WithSteps: 1, Curved: 2 } as const;

export type SeriesKind = "Candlestick" | "Bar" | "Line" | "Area" | "Baseline" | "Histogram";
export const CandlestickSeries = "Candlestick" as const;
export const BarSeries = "Bar" as const;
export const LineSeries = "Line" as const;
export const AreaSeries = "Area" as const;
export const BaselineSeries = "Baseline" as const;
export const HistogramSeries = "Histogram" as const;

export type SeriesData = {
  time: Time;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  value?: number;
  color?: string;
  borderColor?: string;
  wickColor?: string;
};

export type SeriesOptions = {
  displayStyle?: CustomChartStyle;
  boxSize?: number;
  visible?: boolean;
  priceScaleId?: string;
  color?: string;
  lineColor?: string;
  lineWidth?: number;
  lineType?: number;
  lineStyle?: number;
  lineVisible?: boolean;
  pointMarkersVisible?: boolean;
  pointMarkersRadius?: number;
  topColor?: string;
  bottomColor?: string;
  upColor?: string;
  downColor?: string;
  borderUpColor?: string;
  borderDownColor?: string;
  borderVisible?: boolean;
  wickUpColor?: string;
  wickDownColor?: string;
  wickVisible?: boolean;
  thinBars?: boolean;
  openVisible?: boolean;
  base?: number;
  baseValue?: { type: "price"; price: number };
  topLineColor?: string;
  topFillColor1?: string;
  topFillColor2?: string;
  bottomLineColor?: string;
  bottomFillColor1?: string;
  bottomFillColor2?: string;
  priceFormat?: { type?: string; precision?: number; minMove?: number };
  priceLineVisible?: boolean;
  lastValueVisible?: boolean;
  crosshairMarkerVisible?: boolean;
  title?: string;
};
export type CandlestickSeriesOptions = SeriesOptions;

export type PriceScaleOptions = {
  mode?: number;
  invertScale?: boolean;
  autoScale?: boolean;
  visible?: boolean;
  borderVisible?: boolean;
  borderColor?: string;
  scaleMargins?: { top: number; bottom: number };
};

type LineOptions = { visible?: boolean; color?: string; style?: number; width?: number; labelVisible?: boolean; labelBackgroundColor?: string };

export type ChartOptions = {
  autoSize?: boolean;
  width?: number;
  height?: number;
  layout?: {
    background?: { type?: string; color?: string };
    textColor?: string;
    fontSize?: number;
    fontFamily?: string;
    panes?: { enableResize?: boolean; separatorColor?: string; separatorHoverColor?: string };
  };
  grid?: { vertLines?: LineOptions; horzLines?: LineOptions };
  crosshair?: { mode?: number; vertLine?: LineOptions; horzLine?: LineOptions };
  rightPriceScale?: PriceScaleOptions;
  leftPriceScale?: PriceScaleOptions;
  timeScale?: {
    visible?: boolean;
    borderColor?: string;
    timeVisible?: boolean;
    secondsVisible?: boolean;
    rightOffset?: number;
    minBarSpacing?: number;
  };
  handleScroll?: boolean | {
    mouseWheel?: boolean;
    pressedMouseMove?: boolean;
    horzTouchDrag?: boolean;
    vertTouchDrag?: boolean;
  };
  handleScale?: boolean | {
    mouseWheel?: boolean;
    pinch?: boolean;
    axisPressedMouseMove?: boolean;
    axisDoubleClickReset?: boolean;
  };
  localization?: {
    timeFormatter?: (time: Time) => string;
    priceFormatter?: (price: number) => string;
  };
};

export interface ISeriesApi<_Kind extends SeriesKind = SeriesKind> {
  setData(data: readonly SeriesData[]): void;
  update(data: SeriesData): void;
  data(): readonly SeriesData[];
  applyOptions(options: DeepPartial<SeriesOptions>): void;
  options(): SeriesOptions;
  priceToCoordinate(price: number): Coordinate | null;
  coordinateToPrice(coordinate: number): number | null;
  getPane(): IPaneApi;
}

export interface IPaneApi {
  getHeight(): number;
  getStretchFactor(): number;
  setStretchFactor(value: number): void;
  setHeight(value: number): void;
}

export interface IPriceScaleApi {
  applyOptions(options: DeepPartial<PriceScaleOptions>): void;
  options(): PriceScaleOptions;
}

export type MouseEventParams<_Time extends Time = Time> = {
  time?: Time;
  logical?: Logical;
  point?: { x: number; y: number };
  paneIndex?: number;
  seriesData: Map<ISeriesApi, SeriesData>;
  sourceEvent?: Event & Partial<Pick<MouseEvent, "shiftKey" | "altKey" | "ctrlKey" | "metaKey" | "clientX" | "clientY">>;
};

export interface ITimeScaleApi {
  width(): number;
  fitContent(): void;
  getVisibleLogicalRange(): ViewRange | null;
  getVisibleRange(): { from: Time; to: Time } | null;
  setVisibleLogicalRange(range: ViewRange): void;
  setVisibleRange(range: { from: Time; to: Time }): void;
  timeToCoordinate(time: Time): Coordinate | null;
  coordinateToTime(x: number): Time | null;
  logicalToCoordinate(index: Logical): Coordinate | null;
  coordinateToLogical(x: number): Logical | null;
  subscribeVisibleLogicalRangeChange(cb: (range: ViewRange | null) => void): void;
  unsubscribeVisibleLogicalRangeChange(cb: (range: ViewRange | null) => void): void;
  subscribeVisibleTimeRangeChange(cb: (range: { from: Time; to: Time } | null) => void): void;
  unsubscribeVisibleTimeRangeChange(cb: (range: { from: Time; to: Time } | null) => void): void;
  subscribeSizeChange(cb: (width: number, height: number) => void): void;
  unsubscribeSizeChange(cb: (width: number, height: number) => void): void;
}

export interface IChartApi {
  addSeries<K extends SeriesKind>(kind: K, options?: DeepPartial<SeriesOptions>, paneIndex?: number): ISeriesApi<K>;
  removeSeries(series: ISeriesApi): void;
  remove(): void;
  chartElement(): HTMLElement;
  timeScale(): ITimeScaleApi;
  priceScale(id?: string, paneIndex?: number): IPriceScaleApi;
  panes(): IPaneApi[];
  addPane(): IPaneApi;
  removePane(index: number): void;
  applyOptions(options: DeepPartial<ChartOptions>): void;
  options(): ChartOptions;
  subscribeClick(cb: (event: MouseEventParams<Time>) => void): void;
  unsubscribeClick(cb: (event: MouseEventParams<Time>) => void): void;
  subscribeCrosshairMove(cb: (event: MouseEventParams<Time>) => void): void;
  unsubscribeCrosshairMove(cb: (event: MouseEventParams<Time>) => void): void;
  setCrosshairPosition(price: number, time: Time, series: ISeriesApi): void;
  clearCrosshairPosition(): void;
}

export function timeSeconds(time: Time): number {
  if (typeof time === "number") return time;
  if (typeof time === "string") return Date.parse(time) / 1000;
  return Date.UTC(time.year, time.month - 1, time.day) / 1000;
}

function merge<T extends object>(target: T, source: DeepPartial<T> | undefined): T {
  if (!source) return target;
  const out = target as Record<string, unknown>;
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) {
      out[key] = undefined;
    } else if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      const previous = out[key];
      out[key] = merge(
        previous && typeof previous === "object" ? { ...(previous as object) } : {},
        value as DeepPartial<object>,
      );
    } else {
      out[key] = value;
    }
  }
  return target;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function lastValue(data: readonly SeriesData[]): number | null {
  for (let i = data.length - 1; i >= 0; i--) {
    const d = data[i];
    if (finite(d.close)) return d.close;
    if (finite(d.value)) return d.value;
  }
  return null;
}

function formatNumber(value: number, volume = false): string {
  if (!Number.isFinite(value)) return "";
  if (volume) {
    return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 2 }).format(value);
  }
  const abs = Math.abs(value);
  const digits = abs > 0 && abs < 0.01
    ? Math.min(12, Math.ceil(-Math.log10(abs)) + 3)
    : 2;
  return value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

type Pane = IPaneApi & { stretch: number };
type Scale = {
  min: number;
  max: number;
  top: number;
  bottom: number;
  log: boolean;
  invert: boolean;
  base: number;
};
type PriceScale = IPriceScaleApi & {
  pane: Pane;
  id: string;
  opts: PriceScaleOptions;
  frozen: Scale | null;
};
type NativeSeries = ISeriesApi & {
  kind: SeriesKind;
  pane: Pane;
  opts: SeriesOptions;
  points: SeriesData[];
  lookup: Map<number, SeriesData>;
  priceChart?: PriceChartData;
};

export function createChart(
  host: HTMLElement,
  initial: DeepPartial<ChartOptions> = {},
  canPan: () => boolean = () => true,
): IChartApi {
  const element = document.createElement("div");
  element.className = "lena-canvas-chart";
  element.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden;touch-action:none;user-select:none;";
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;position:absolute;left:0;top:0;width:100%;height:100%;";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Price chart");
  element.appendChild(canvas);
  host.appendChild(element);

  let options: ChartOptions = merge<ChartOptions>({
    autoSize: true,
    layout: { background: { type: ColorType.Solid, color: "#000000" }, textColor: "#d1d4dc", fontSize: 11 },
    crosshair: { mode: CrosshairMode.Normal },
    rightPriceScale: { scaleMargins: { top: 0.05, bottom: 0.08 } },
    timeScale: { visible: true, timeVisible: true },
    handleScroll: true,
    handleScale: true,
  }, initial);

  let disposed = false;
  let frame = 0;
  let width = Math.max(1, host.clientWidth || options.width || 300);
  let height = Math.max(1, host.clientHeight || options.height || 150);
  let view: ViewRange = { from: -0.5, to: 99.5 };
  let initialized = false;
  let timeline: number[] = [];
  let timelineIndex = new Map<number, number>();
  let timelineDirty = true;
  let scalesDirty = true;
  let scaleCache = new Map<PriceScale, Scale>();
  let crosshair: { x: number; y: number; anchor?: { price: number; time: Time; series: ISeriesApi } } | null = null;
  const series: NativeSeries[] = [];
  const panes: Pane[] = [];
  const scales = new Map<Pane, Map<string, PriceScale>>();
  const logicalListeners = new Set<(range: ViewRange | null) => void>();
  const timeListeners = new Set<(range: { from: Time; to: Time } | null) => void>();
  const sizeListeners = new Set<(width: number, height: number) => void>();
  const clickListeners = new Set<(event: MouseEventParams<Time>) => void>();
  const moveListeners = new Set<(event: MouseEventParams<Time>) => void>();

  let compressedCache: {
    data: PriceChartData;
    timeline: number[];
    from: number;
    to: number;
    layout: CompressedLayout | null;
  } | null = null;

  let layoutCache: { left: number; right: number; plotWidth: number } | null = null;

  function invalidate(data = false) {
    if (data) timelineDirty = true;
    scalesDirty = true;
    layoutCache = null;
    if (!disposed && !frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        render();
      });
    }
  }

  function makePane(): Pane {
    const pane: Pane = {
      stretch: panes.length === 0 ? 3 : 1,
      getHeight: () => paneRect(pane).height,
      getStretchFactor: () => pane.stretch,
      setStretchFactor: (value) => {
        if (finite(value) && value > 0) {
          pane.stretch = value;
          invalidate();
        }
      },
      setHeight: (value) => {
        const total = Math.max(1, height - axisHeight());
        if (value > 0 && value < total) {
          const others = panes.filter((p) => p !== pane).reduce((sum, p) => sum + p.stretch, 0);
          pane.stretch = others ? (value / (total - value)) * others : 1;
          invalidate();
        }
      },
    };
    panes.push(pane);
    scales.set(pane, new Map());
    return pane;
  }
  makePane();

  function axisHeight() {
    return options.timeScale?.visible === false ? 0 : 28;
  }

  function paneRect(pane: Pane) {
    const available = Math.max(1, height - axisHeight());
    const total = panes.reduce((sum, p) => sum + p.stretch, 0);
    let top = 0;
    for (const p of panes) {
      const h = available * p.stretch / total;
      if (p === pane) return { top, height: Math.max(1, h) };
      top += h;
    }
    return { top: 0, height: available };
  }

  function getScale(id = "right", paneIndex = 0): PriceScale {
    const pane = panes[paneIndex] ?? panes[0];
    const map = scales.get(pane)!;
    let scale = map.get(id);
    if (!scale) {
      const defaults = id === "right"
        ? merge<PriceScaleOptions>({ mode: 0, autoScale: true, visible: true, scaleMargins: { top: 0.05, bottom: 0.08 } },
            paneIndex === 0 ? options.rightPriceScale : {})
        : { mode: 0, autoScale: true, visible: false, scaleMargins: { top: 0.05, bottom: 0.08 } };
      scale = {
        pane, id, opts: defaults, frozen: null,
        applyOptions(patch) {
          const before = this.opts.autoScale !== false ? computeScale(this) : this.frozen;
          merge(this.opts, patch as DeepPartial<PriceScaleOptions>);
          if (patch.scaleMargins === undefined && "scaleMargins" in patch) {
            this.opts.scaleMargins = { top: 0.05, bottom: 0.08 };
          }
          if (this.opts.autoScale === false) this.frozen = before ? { ...before } : null;
          else this.frozen = null;
          invalidate();
        },
        options() { return this.opts; },
      };
      map.set(id, scale);
    }
    return scale;
  }

  function ensureTimeline() {
    if (!timelineDirty) return;
    const all = new Set<number>();
    for (const s of series) {
      for (const d of s.points) {
        const t = timeSeconds(d.time);
        if (Number.isFinite(t)) all.add(t);
      }
    }
    timeline = [...all].sort((a, b) => a - b);
    timelineIndex = new Map(timeline.map((t, i) => [t, i]));
    timelineDirty = false;
  }

  function timeIndex(time: Time): number | null {
    ensureTimeline();
    const t = timeSeconds(time);
    const exact = timelineIndex.get(t);
    return exact ?? null;
  }

  function indexTime(index: number): Time | null {
    ensureTimeline();
    if (!timeline.length) return null;
    const i = Math.round(index);
    if (i < 0 || i >= timeline.length) return null;
    return timeline[i];
  }

  function seriesScale(s: NativeSeries): PriceScale {
    return getScale(s.opts.priceScaleId || "right", Math.max(0, panes.indexOf(s.pane)));
  }

  function computeScale(ps: PriceScale): Scale {
    if (scalesDirty) {
      scaleCache = new Map();
      scalesDirty = false;
    }
    const cached = scaleCache.get(ps);
    if (cached) return cached;
    ensureTimeline();
    const rect = paneRect(ps.pane);
    const margins = ps.opts.scaleMargins ?? { top: 0.05, bottom: 0.08 };
    const top = rect.top + rect.height * margins.top;
    const bottom = rect.top + rect.height * (1 - margins.bottom);
    const log = ps.opts.mode === PriceScaleMode.Logarithmic;
    if (ps.opts.autoScale === false && ps.frozen) {
      const frozen = { ...ps.frozen, top, bottom, log, invert: !!ps.opts.invertScale };
      scaleCache.set(ps, frozen);
      return frozen;
    }

    let min = Infinity;
    let max = -Infinity;
    let base = 0;
    let haveBase = false;
    const first = Math.max(0, Math.floor(view.from));
    const last = Math.min(timeline.length - 1, Math.ceil(view.to));
    const t0 = timeline[first] ?? -Infinity;
    const t1 = timeline[last] ?? Infinity;

    for (const s of series) {
      if (s.opts.visible === false || seriesScale(s) !== ps) continue;
      const data = s.points;
      let lo = 0;
      let hi = data.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (timeSeconds(data[mid].time) < t0) lo = mid + 1;
        else hi = mid;
      }
      for (let i = lo; i < data.length; i++) {
        const d = data[i];
        if (timeSeconds(d.time) > t1) break;
        const values = finite(d.high) && finite(d.low) ? [d.low, d.high] : finite(d.value) ? [d.value] : [];
        for (const v of values) {
          if (log && v <= 0) continue;
          min = Math.min(min, v);
          max = Math.max(max, v);
        }
        if (!haveBase) {
          const v = finite(d.open) ? d.open : finite(d.close) ? d.close : d.value;
          if (finite(v)) {
            base = v;
            haveBase = true;
          }
        }
        if (s.kind === "Histogram") {
          const b = s.opts.base ?? 0;
          if (!log || b > 0) {
            min = Math.min(min, b);
            max = Math.max(max, b);
          }
        }
      }
    }
    for (const s of series) {
      if (s.opts.visible === false || seriesScale(s) !== ps) continue;
      const transformed = getPriceChart(s);
      if (!transformed) continue;
      const m = compressed();
      if (!m || m.data !== transformed) continue;
      for (const { element: e } of m.slots) {
        const half = transformed.style === "pnf" ? transformed.size / 2 : 0;
        for (const v of [e.low - half, e.high + half]) {
          if (log && v <= 0) continue;
          min = Math.min(min, v);
          max = Math.max(max, v);
        }
      }
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      min = log ? 1 : 0;
      max = log ? 10 : 1;
    }
    if (min === max) {
      const pad = Math.abs(min) * 0.01 || 1;
      min -= pad;
      max += pad;
      if (log && min <= 0) min = max / 2;
    }
    const result = { min, max, top, bottom: Math.max(top + 1, bottom), log, invert: !!ps.opts.invertScale, base };
    scaleCache.set(ps, result);
    return result;
  }

  function toY(scale: Scale, price: number): number | null {
    if (!Number.isFinite(price) || (scale.log && price <= 0)) return null;
    const a = scale.log ? Math.log(scale.min) : scale.min;
    const b = scale.log ? Math.log(scale.max) : scale.max;
    const v = scale.log ? Math.log(price) : price;
    let ratio = (v - a) / (b - a);
    if (scale.invert) ratio = 1 - ratio;
    return scale.bottom - ratio * (scale.bottom - scale.top);
  }

  function fromY(scale: Scale, y: number): number {
    let ratio = (scale.bottom - y) / (scale.bottom - scale.top);
    if (scale.invert) ratio = 1 - ratio;
    if (scale.log) return Math.exp(Math.log(scale.min) + ratio * (Math.log(scale.max) - Math.log(scale.min)));
    return scale.min + ratio * (scale.max - scale.min);
  }

  function formatPrice(price: number, ps: PriceScale): string {
    const s = series.find((item) => seriesScale(item) === ps);
    if (ps.opts.mode === PriceScaleMode.Percentage) {
      const base = computeScale(ps).base;
      if (base) return `${((price / base - 1) * 100).toFixed(2)}%`;
    }
    if (ps.opts.mode === PriceScaleMode.IndexTo100) {
      const base = computeScale(ps).base;
      if (base) return `${((price / base) * 100).toFixed(2)}`;
    }
    if (s?.opts.priceFormat?.type === "volume") return formatNumber(price, true);
    if (ps.id === "right" && ps.pane === panes[0] && options.localization?.priceFormatter) {
      return options.localization.priceFormatter(price);
    }
    const precision = s?.opts.priceFormat?.precision;
    if (finite(precision)) return price.toFixed(Math.max(0, Math.min(20, precision)));
    return formatNumber(price);
  }

  function formatTime(time: Time): string {
    if (options.localization?.timeFormatter) return options.localization.timeFormatter(time);
    const d = new Date(timeSeconds(time) * 1000);
    if (options.timeScale?.timeVisible) {
      return d.toLocaleString(undefined, {
        month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
        ...(options.timeScale.secondsVisible ? { second: "2-digit" as const } : {}),
      });
    }
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit" });
  }

  function layout() {
    if (layoutCache && !scalesDirty && !timelineDirty) return layoutCache;
    const ctx = canvas.getContext("2d");
    let right = 64;
    let left = 0;
    const fontSize = options.layout?.fontSize ?? 11;
    const font = `${fontSize}px ${options.layout?.fontFamily ?? "system-ui, sans-serif"}`;
    const measure = (text: string) => {
      if (ctx) {
        if (ctx.font !== font) ctx.font = font;
        return ctx.measureText(text).width;
      }
      return text.length * fontSize * 0.6;
    };
    for (const pane of panes) {
      const index = panes.indexOf(pane);
      const ps = getScale("right", index);
      if (ps.opts.visible === false) continue;
      const sc = computeScale(ps);
      for (const v of [sc.min, sc.max]) right = Math.max(right, measure(formatPrice(v, ps)) + 16);
    }
    for (const pane of panes) {
      for (const ps of scales.get(pane)!.values()) {
        if (ps.id !== "right" && ps.opts.visible) {
          const sc = computeScale(ps);
          for (const v of [sc.min, sc.max]) left = Math.max(left, measure(formatPrice(v, ps)) + 16);
        }
      }
    }
    right = Math.min(right, Math.max(30, width * 0.35));
    left = Math.min(left, Math.max(0, width * 0.25));
    layoutCache = { left, right, plotWidth: Math.max(1, width - left - right) };
    return layoutCache;
  }

  function getPriceChart(s: NativeSeries): PriceChartData | null {
    const style = s.opts.displayStyle;
    if (!style || !isPriceChartStyle(style)) return null;
    if (!s.priceChart || s.priceChart.style !== style) {
      const bars = s.points.flatMap((d) =>
        finite(d.open) && finite(d.high) && finite(d.low) && finite(d.close)
          ? [{ time: timeSeconds(d.time), open: d.open, high: d.high, low: d.low, close: d.close, volume: 0 }]
          : []);
      s.priceChart = buildPriceChart(bars, style, { size: s.opts.boxSize });
    }
    return s.priceChart;
  }

  function compressed(): CompressedLayout | null {
    const s = series.find((item) => item.pane === panes[0] && item.opts.visible !== false &&
      item.opts.displayStyle !== undefined && isPriceChartStyle(item.opts.displayStyle));
    if (!s) return null;
    const data = getPriceChart(s);
    if (!data) return null;
    ensureTimeline();
    if (!compressedCache || compressedCache.data !== data || compressedCache.timeline !== timeline ||
        compressedCache.from !== view.from || compressedCache.to !== view.to) {
      compressedCache = {
        data, timeline, from: view.from, to: view.to,
        layout: buildCompressedLayout(data, timeline, timelineIndex, view),
      };
    }
    return compressedCache.layout;
  }

  function chartX(index: number, range: ViewRange, left: number, plotWidth: number): number {
    const m = compressed();
    return m ? compressedIndexToX(m, index, left, plotWidth) : indexToX(index, range, left, plotWidth);
  }

  function chartIndex(x: number, range: ViewRange, left: number, plotWidth: number): number {
    const m = compressed();
    return m ? compressedXToIndex(m, x, left, plotWidth) : xToIndex(x, range, left, plotWidth);
  }

  function xOf(index: number): number {
    const l = layout();
    return chartX(index, view, l.left, l.plotWidth);
  }

  function visibleTimeRange(): { from: Time; to: Time } | null {
    ensureTimeline();
    if (!timeline.length) return null;
    const a = Math.max(0, Math.min(timeline.length - 1, Math.ceil(view.from)));
    const b = Math.max(0, Math.min(timeline.length - 1, Math.floor(view.to)));
    return { from: timeline[a], to: timeline[b] };
  }

  function setView(next: ViewRange) {
    if (!finite(next.from) || !finite(next.to) || next.to <= next.from) return;
    ensureTimeline();
    const minSpacing = options.timeScale?.minBarSpacing;
    const maxSpan = finite(minSpacing) && minSpacing > 0
      ? Math.max(3, layout().plotWidth / minSpacing)
      : Infinity;
    const clamped = clampView(next, timeline.length, maxSpan);
    if (clamped.from === view.from && clamped.to === view.to) return;
    view = clamped;
    initialized = true;
    invalidate();
    for (const cb of logicalListeners) cb({ ...view });
    const tr = visibleTimeRange();
    for (const cb of timeListeners) cb(tr);
  }

  const timeScale: ITimeScaleApi = {
    width: () => layout().plotWidth,
    fitContent() {
      ensureTimeline();
      if (timeline.length) setView({ from: -0.5, to: Math.max(2.5, timeline.length - 0.5) });
    },
    getVisibleLogicalRange: () => ({ ...view }),
    getVisibleRange: visibleTimeRange,
    setVisibleLogicalRange: setView,
    setVisibleRange(range) {
      ensureTimeline();
      if (!timeline.length) return;
      const a = lowerBound(timeline, timeSeconds(range.from));
      const b = lowerBound(timeline, timeSeconds(range.to));
      setView({ from: a, to: Math.max(a + 3, b) });
    },
    timeToCoordinate(time) {
      const i = timeIndex(time);
      return i === null ? null : xOf(i);
    },
    coordinateToTime(x) {
      const l = layout();
      return indexTime(chartIndex(x, view, l.left, l.plotWidth));
    },
    logicalToCoordinate: (index) => finite(index) ? xOf(index) : null,
    coordinateToLogical(x) {
      const l = layout();
      return chartIndex(x, view, l.left, l.plotWidth);
    },
    subscribeVisibleLogicalRangeChange: (cb) => { logicalListeners.add(cb); },
    unsubscribeVisibleLogicalRangeChange: (cb) => { logicalListeners.delete(cb); },
    subscribeVisibleTimeRangeChange: (cb) => { timeListeners.add(cb); },
    unsubscribeVisibleTimeRangeChange: (cb) => { timeListeners.delete(cb); },
    subscribeSizeChange: (cb) => { sizeListeners.add(cb); },
    unsubscribeSizeChange: (cb) => { sizeListeners.delete(cb); },
  };

  function dataChanged(s: NativeSeries) {
    s.priceChart = undefined;
    s.lookup = new Map(s.points.map((d) => [timeSeconds(d.time), d]));
    invalidate(true);
    if (!initialized && s.points.length) {
      ensureTimeline();
      initialized = true;
      const offset = options.timeScale?.rightOffset;
      const right = finite(offset) ? Math.max(0, offset) : 0;
      view = { from: -0.5, to: Math.max(2.5, timeline.length - 0.5 + right) };
    }
  }

  function drawSeries(ctx: CanvasRenderingContext2D, s: NativeSeries) {
    if (s.opts.visible === false) return;
    const ps = seriesScale(s);
    const sc = computeScale(ps);
    const l = layout();
    const rect = paneRect(s.pane);
    const spacing = l.plotWidth / (view.to - view.from);
    const bodyWidth = Math.max(1, Math.min(24, spacing * 0.7));
    const o = s.opts;
    const points: { x: number; y: number; value: number }[] = [];

    ctx.save();
    ctx.beginPath();
    ctx.rect(l.left, rect.top, l.plotWidth, rect.height);
    ctx.clip();

    const firstTime = timeline[Math.max(0, Math.floor(view.from) - 1)] ?? -Infinity;
    const lastTime = timeline[Math.min(timeline.length - 1, Math.ceil(view.to) + 1)] ?? Infinity;
    let lo = 0;
    let hi = s.points.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (timeSeconds(s.points[mid].time) < firstTime) lo = mid + 1;
      else hi = mid;
    }

    const flush = () => {
      if (!points.length) return;
      const color = o.lineColor ?? o.color ?? "#7c4dff";
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          const p = points[i];
          const prev = points[i - 1];
          if (o.lineType === LineType.WithSteps) {
            ctx.lineTo(p.x, prev.y);
            ctx.lineTo(p.x, p.y);
          } else if (o.lineType === LineType.Curved) {
            const mid = (prev.x + p.x) / 2;
            ctx.bezierCurveTo(mid, prev.y, mid, p.y, p.x, p.y);
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
      };
      if (s.kind === "Area") {
        trace();
        ctx.lineTo(points[points.length - 1].x, rect.top + rect.height);
        ctx.lineTo(points[0].x, rect.top + rect.height);
        ctx.closePath();
        const gradient = ctx.createLinearGradient(0, rect.top, 0, rect.top + rect.height);
        gradient.addColorStop(0, o.topColor ?? "rgba(124,77,255,0.32)");
        gradient.addColorStop(1, o.bottomColor ?? "rgba(124,77,255,0.02)");
        ctx.fillStyle = gradient;
        ctx.fill();
      }
      if (s.kind === "Baseline") {
        const baseY = toY(sc, o.baseValue?.price ?? 0) ?? rect.top + rect.height / 2;
        for (const upper of [true, false]) {
          ctx.save();
          ctx.beginPath();
          const top = upper ? rect.top : Math.max(rect.top, baseY);
          const bottom = upper ? Math.min(rect.top + rect.height, baseY) : rect.top + rect.height;
          ctx.rect(l.left, top, l.plotWidth, Math.max(0, bottom - top));
          ctx.clip();
          trace();
          ctx.lineTo(points[points.length - 1].x, baseY);
          ctx.lineTo(points[0].x, baseY);
          ctx.closePath();
          const gradient = ctx.createLinearGradient(0, upper ? rect.top : baseY, 0, upper ? baseY : rect.top + rect.height);
          gradient.addColorStop(0, upper ? (o.topFillColor1 ?? "rgba(8,153,129,0.28)") : (o.bottomFillColor1 ?? "rgba(242,54,69,0.02)"));
          gradient.addColorStop(1, upper ? (o.topFillColor2 ?? "rgba(8,153,129,0.02)") : (o.bottomFillColor2 ?? "rgba(242,54,69,0.28)"));
          ctx.fillStyle = gradient;
          ctx.fill();
          trace();
          ctx.strokeStyle = upper ? (o.topLineColor ?? "#089981") : (o.bottomLineColor ?? "#f23645");
          ctx.lineWidth = o.lineWidth ?? 2;
          ctx.stroke();
          ctx.restore();
        }
      } else if (o.lineVisible !== false) {
        trace();
        ctx.strokeStyle = color;
        ctx.lineWidth = o.lineWidth ?? 2;
        ctx.setLineDash(o.lineStyle === 1 ? [1, 2] : o.lineStyle === 2 ? [5, 4] : []);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (o.pointMarkersVisible) {
        ctx.fillStyle = o.color ?? color;
        for (const p of points) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, o.pointMarkersRadius ?? Math.max(2, (o.lineWidth ?? 2) + 1), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      points.length = 0;
    };

    const transformed = getPriceChart(s);
    const mapping = compressed();
    if (transformed) {
      if (mapping && mapping.data === transformed) {
        drawPriceChart({
          ctx, layout: mapping, left: l.left, width: l.plotWidth,
          top: rect.top, height: rect.height, y: (price) => toY(sc, price),
          up: o.upColor ?? "#089981", down: o.downColor ?? "#f23645",
        });
      } else if (!transformed.elements.length && s.points.length) {
        // A completely flat market produces no price-based elements.
        const close = s.points[0].close;
        const y = finite(close) ? toY(sc, close) : null;
        if (y !== null) {
          ctx.strokeStyle = o.upColor ?? "#089981";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(l.left, y);
          ctx.lineTo(l.left + l.plotWidth, y);
          ctx.stroke();
        }
      }
      lo = s.points.length;
    }

    for (let i = lo; i < s.points.length; i++) {
      const d = s.points[i];
      const t = timeSeconds(d.time);
      if (t > lastTime) break;
      const index = timelineIndex.get(t);
      if (index === undefined) continue;
      const x = chartX(index, view, l.left, l.plotWidth);
      let pointWidth = bodyWidth;
      if (mapping) {
        const a = chartX(index - 0.5, view, l.left, l.plotWidth);
        const b = chartX(index + 0.5, view, l.left, l.plotWidth);
        if ((s.kind === "Histogram" || s.kind === "Candlestick" || s.kind === "Bar") && b - a <= 0) continue;
        pointWidth = Math.max(1, Math.min(24, (b - a) * 0.7));
      }

      if (o.displayStyle === "columns" || o.displayStyle === "highLow") {
        const value = finite(d.close) ? d.close : d.value;
        if (!finite(value)) continue;
        const previous = i > 0 ? s.points[i - 1] : undefined;
        const reference = previous && finite(previous.close) ? previous.close : d.open;
        const up = !finite(reference) || value >= reference;
        const color = d.color ?? (up ? (o.upColor ?? "#089981") : (o.downColor ?? "#f23645"));
        const w = Math.max(1, Math.min(40, spacing * 0.7));
        ctx.fillStyle = color;
        if (o.displayStyle === "columns") {
          const y = toY(sc, value);
          if (y === null) continue;
          let base = sc.invert ? rect.top : rect.top + rect.height;
          if (finite(o.base)) {
            const explicitBase = toY(sc, o.base);
            if (explicitBase !== null) base = explicitBase;
          } else if (sc.min < 0 && sc.max > 0) {
            base = toY(sc, 0) ?? base;
          }
          ctx.fillRect(x - w / 2, Math.min(y, base), w, Math.max(1, Math.abs(base - y)));
        } else {
          if (!finite(d.high) || !finite(d.low)) continue;
          const high = toY(sc, d.high);
          const low = toY(sc, d.low);
          if (high === null || low === null) continue;
          ctx.fillRect(x - w / 2, Math.min(high, low), w, Math.max(1, Math.abs(low - high)));
        }
        continue;
      }

      if (s.kind === "Candlestick" || s.kind === "Bar") {
        if (!finite(d.open) || !finite(d.high) || !finite(d.low) || !finite(d.close)) continue;
        const high = toY(sc, d.high);
        const low = toY(sc, d.low);
        const open = toY(sc, d.open);
        const close = toY(sc, d.close);
        if (high === null || low === null || open === null || close === null) continue;
        const up = d.close >= d.open;
        const color = d.color ?? (up ? (o.upColor ?? "#089981") : (o.downColor ?? "#f23645"));
        ctx.lineWidth = 1;
        if (s.kind === "Bar") {
          ctx.strokeStyle = color;
          ctx.lineWidth = o.thinBars ? 1 : 1.5;
          ctx.beginPath();
          ctx.moveTo(x, high);
          ctx.lineTo(x, low);
          if (o.openVisible !== false) {
            ctx.moveTo(x - pointWidth / 2, open);
            ctx.lineTo(x, open);
          }
          ctx.moveTo(x, close);
          ctx.lineTo(x + pointWidth / 2, close);
          ctx.stroke();
        } else {
          if (o.wickVisible !== false) {
            ctx.strokeStyle = d.wickColor ?? (up ? o.wickUpColor : o.wickDownColor) ?? color;
            ctx.beginPath();
            ctx.moveTo(x, high);
            ctx.lineTo(x, low);
            ctx.stroke();
          }
          const top = Math.min(open, close);
          const h = Math.max(1, Math.abs(close - open));
          ctx.fillStyle = color;
          ctx.fillRect(x - pointWidth / 2, top, pointWidth, h);
          if (o.borderVisible !== false) {
            ctx.strokeStyle = d.borderColor ?? (up ? o.borderUpColor : o.borderDownColor) ?? color;
            ctx.strokeRect(x - pointWidth / 2, top, pointWidth, h);
          }
        }
      } else if (s.kind === "Histogram") {
        if (!finite(d.value)) continue;
        const y = toY(sc, d.value);
        const base = toY(sc, o.base ?? 0) ?? (sc.invert ? rect.top : rect.top + rect.height);
        if (y === null) continue;
        ctx.fillStyle = d.color ?? o.color ?? "#26a69a";
        ctx.fillRect(x - pointWidth / 2, Math.min(y, base), pointWidth, Math.max(1, Math.abs(base - y)));
      } else {
        const value = finite(d.value) ? d.value : d.close;
        const y = finite(value) ? toY(sc, value) : null;
        if (y === null || !finite(value)) flush();
        else points.push({ x, y, value });
      }
    }
    flush();

    const value = lastValue(s.points);
    if (value !== null && o.priceLineVisible !== false) {
      const y = toY(sc, value);
      if (y !== null) {
        ctx.strokeStyle = o.color ?? o.lineColor ?? "#94a3b8";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(l.left, y);
        ctx.lineTo(l.left + l.plotWidth, y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  function render() {
    if (disposed) return;
    ensureTimeline();
    // Recalculate once per frame to account for font loading and custom formatters.
    layoutCache = null;
    const dpr = window.devicePixelRatio || 1;
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = options.layout?.background?.color ?? "#000000";
    ctx.fillRect(0, 0, width, height);
    const fontSize = options.layout?.fontSize ?? 11;
    const font = `${fontSize}px ${options.layout?.fontFamily ?? "system-ui, sans-serif"}`;
    ctx.font = font;
    const l = layout();
    const right = l.left + l.plotWidth;
    const bottom = height - axisHeight();
    const textColor = options.layout?.textColor ?? "#d1d4dc";

    panes.forEach((pane, pi) => {
      const rect = paneRect(pane);
      const ps = getScale("right", pi);
      const sc = computeScale(ps);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, rect.top, width, rect.height);
      ctx.clip();

      const ticks = sc.log
        ? Array.from({ length: 6 }, (_, i) => Math.exp(Math.log(sc.min) + (Math.log(sc.max) - Math.log(sc.min)) * i / 5))
        : priceTicks(sc.min, sc.max, Math.max(2, Math.floor(rect.height / 55)));
      for (const price of ticks) {
        const y = toY(sc, price);
        if (y === null) continue;
        if (options.grid?.horzLines?.visible !== false) {
          ctx.strokeStyle = options.grid?.horzLines?.color ?? "#2a2e39";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(l.left, Math.round(y) + 0.5);
          ctx.lineTo(right, Math.round(y) + 0.5);
          ctx.stroke();
        }
        if (ps.opts.visible !== false) {
          ctx.fillStyle = textColor;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(formatPrice(price, ps), right + 6, y);
        }
      }

      if (options.grid?.vertLines?.visible !== false) {
        const count = Math.max(2, Math.floor(l.plotWidth / 130));
        const spacing = Math.max(1, Math.ceil((view.to - view.from) / count));
        ctx.strokeStyle = options.grid?.vertLines?.color ?? "#2a2e39";
        for (let i = Math.max(0, Math.ceil(view.from / spacing) * spacing);
          i <= Math.min(timeline.length - 1, view.to); i += spacing) {
          const x = chartX(i, view, l.left, l.plotWidth);
          ctx.beginPath();
          ctx.moveTo(x, rect.top);
          ctx.lineTo(x, rect.top + rect.height);
          ctx.stroke();
        }
      }

      for (const s of series) if (s.pane === pane) drawSeries(ctx, s);

      for (const other of scales.get(pane)!.values()) {
        if (other.id === "right" || !other.opts.visible) continue;
        const osc = computeScale(other);
        ctx.fillStyle = textColor;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (const v of priceTicks(osc.min, osc.max, 4)) {
          const y = toY(osc, v);
          if (y !== null) ctx.fillText(formatPrice(v, other), l.left - 6, y);
        }
      }

      for (const s of series) {
        if (s.pane !== pane || s.opts.visible === false) continue;
        const value = lastValue(s.points);
        const scale = seriesScale(s);
        if (value !== null && s.opts.lastValueVisible !== false && scale.id === "right") {
          const y = toY(computeScale(scale), value);
          if (y !== null && y >= rect.top && y <= rect.top + rect.height) {
            ctx.fillStyle = s.opts.color ?? s.opts.lineColor ?? "#334155";
            ctx.fillRect(right, y - 9, width - right, 18);
            ctx.fillStyle = "#ffffff";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(formatPrice(value, scale), right + 6, y);
          }
        }
      }

      if (pi > 0) {
        ctx.strokeStyle = options.layout?.panes?.separatorColor ?? "#2a2e39";
        ctx.beginPath();
        ctx.moveTo(0, rect.top);
        ctx.lineTo(width, rect.top);
        ctx.stroke();
      }
      ctx.restore();
    });

    ctx.strokeStyle = options.rightPriceScale?.borderColor ?? "#2a2e39";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(right + 0.5, 0);
    ctx.lineTo(right + 0.5, bottom);
    ctx.lineTo(l.left, bottom);
    if (l.left > 0) ctx.lineTo(l.left, 0);
    ctx.stroke();

    if (axisHeight()) {
      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const count = Math.max(2, Math.floor(l.plotWidth / 130));
      const spacing = Math.max(1, Math.ceil((view.to - view.from) / count));
      let previousEnd = -Infinity;
      for (let i = Math.max(0, Math.ceil(view.from / spacing) * spacing);
        i <= Math.min(timeline.length - 1, view.to); i += spacing) {
        const x = chartX(i, view, l.left, l.plotWidth);
        const label = formatTime(timeline[i]);
        const half = ctx.measureText(label).width / 2;
        if (x - half >= l.left && x + half <= right && x - half > previousEnd + 4) {
          ctx.fillText(label, x, bottom + axisHeight() / 2);
          previousEnd = x + half;
        }
      }
    }

    if (crosshair?.anchor) {
      const { price, time, series: anchored } = crosshair.anchor;
      const ax = timeScale.timeToCoordinate(time);
      const original = anchored as NativeSeries;
      const target = series.includes(original) ? original :
        series.find((s) => panes.includes(original.pane) && s.pane === original.pane &&
          s.opts.visible !== false && (s.opts.priceScaleId || "right") === (original.opts.priceScaleId || "right"));
      const ay = target?.priceToCoordinate(price) ?? null;
      crosshair = { x: ax ?? -Infinity, y: ay ?? -Infinity, anchor: crosshair.anchor };
    }
    if (crosshair && options.crosshair?.mode !== CrosshairMode.Hidden &&
        crosshair.x >= l.left && crosshair.x <= right && crosshair.y >= 0 && crosshair.y <= bottom) {
      let { x, y } = crosshair;
      const hoverTime = indexTime(chartIndex(x, view, l.left, l.plotWidth));
      const hoverPane = panes[paneAt(y)];
      if (options.crosshair?.mode === CrosshairMode.Magnet && hoverTime !== null) {
        const index = timelineIndex.get(timeSeconds(hoverTime));
        if (index !== undefined) x = chartX(index, view, l.left, l.plotWidth);
        const main = series.find((s) => s.pane === hoverPane && s.opts.visible !== false &&
          s.lookup.has(timeSeconds(hoverTime)));
        if (main) {
          const d = main.lookup.get(timeSeconds(hoverTime))!;
          const value = finite(d.close) ? d.close : d.value;
          if (finite(value)) {
            const snapped = toY(computeScale(seriesScale(main)), value);
            if (snapped !== null) y = snapped;
          }
        }
      }
      if (hoverTime !== null) {
        for (const s of series) {
          if (s.opts.visible === false || s.opts.crosshairMarkerVisible === false) continue;
          if (s.kind !== "Line" && s.kind !== "Area" && s.kind !== "Baseline") continue;
          const d = s.lookup.get(timeSeconds(hoverTime));
          if (!d) continue;
          const value = finite(d.value) ? d.value : d.close;
          if (!finite(value)) continue;
          const my = toY(computeScale(seriesScale(s)), value);
          const rect = paneRect(s.pane);
          if (my === null || my < rect.top || my > rect.top + rect.height) continue;
          const index = timelineIndex.get(timeSeconds(hoverTime))!;
          ctx.beginPath();
          ctx.arc(chartX(index, view, l.left, l.plotWidth), my, Math.max(3, (s.opts.lineWidth ?? 2) + 1), 0, Math.PI * 2);
          ctx.fillStyle = d.color ?? s.opts.lineColor ?? s.opts.color ?? "#7c4dff";
          ctx.fill();
        }
      }
      ctx.strokeStyle = options.crosshair?.vertLine?.color ?? "rgba(178,181,190,0.45)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (options.crosshair?.vertLine?.visible !== false) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, bottom);
      }
      if (options.crosshair?.horzLine?.visible !== false) {
        ctx.moveTo(l.left, y);
        ctx.lineTo(right, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      const pi = paneAt(y);
      const ps = getScale("right", pi);
      const price = fromY(computeScale(ps), y);
      ctx.fillStyle = options.crosshair?.horzLine?.labelBackgroundColor ?? "#334155";
      ctx.fillRect(right, y - 10, width - right, 20);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(formatPrice(price, ps), right + 6, y);

      const t = indexTime(chartIndex(x, view, l.left, l.plotWidth));
      ctx.font = font;
      if (t !== null && panes.length > 1 && options.crosshair?.horzLine?.labelVisible !== false) {
        panes.forEach((pane, index) => {
          if (index === pi) return;
          const other = getScale("right", index);
          if (other.opts.visible === false) return;
          const candidates = series.filter((s) => s.pane === pane && s.opts.visible !== false &&
            seriesScale(s) === other);
          for (const s of candidates) {
            const d = s.lookup.get(timeSeconds(t));
            if (!d) continue;
            const value = finite(d.close) ? d.close : d.value;
            if (!finite(value)) continue;
            const otherY = toY(computeScale(other), value);
            const rect = paneRect(pane);
            if (otherY === null || otherY < rect.top || otherY > rect.top + rect.height) continue;
            const labelHeight = Math.min(20, rect.height);
            const labelY = Math.max(rect.top + labelHeight / 2,
              Math.min(rect.top + rect.height - labelHeight / 2, otherY));
            ctx.save();
            ctx.strokeStyle = options.crosshair?.horzLine?.color ?? options.crosshair?.vertLine?.color ??
              "rgba(178,181,190,0.45)";
            if (options.crosshair?.horzLine?.visible !== false) {
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(l.left, otherY);
              ctx.lineTo(right, otherY);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.fillStyle = options.crosshair?.horzLine?.labelBackgroundColor ?? "#334155";
            ctx.fillRect(right, labelY - labelHeight / 2, width - right, labelHeight);
            ctx.fillStyle = "#fff";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(formatPrice(value, other), right + 6, labelY);
            ctx.restore();
            break;
          }
        });
      }
      if (t !== null && options.crosshair?.vertLine?.labelVisible !== false) {
        const label = formatTime(t);
        const w = ctx.measureText(label).width + 12;
        const tx = Math.max(l.left, Math.min(right - w, x - w / 2));
        const drawTime = (top: number, h: number) => {
          ctx.fillStyle = options.crosshair?.vertLine?.labelBackgroundColor ?? "#334155";
          ctx.fillRect(tx, top, w, h);
          ctx.fillStyle = "#fff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, tx + w / 2, top + h / 2);
        };
        if (axisHeight()) drawTime(bottom, axisHeight());
        panes.forEach((pane, index) => {
          if (axisHeight() && index === panes.length - 1) return;
          if (panes.length === 1 && axisHeight()) return;
          const rect = paneRect(pane);
          const h = Math.min(20, rect.height);
          drawTime(rect.top + rect.height - h, h);
        });
      }
    }
  }

  function paneAt(y: number): number {
    for (let i = 0; i < panes.length; i++) {
      const r = paneRect(panes[i]);
      if (y < r.top + r.height) return i;
    }
    return panes.length - 1;
  }

  function eventParams(x: number, y: number, sourceEvent?: Event): MouseEventParams<Time> {
    const l = layout();
    const logical = chartIndex(x, view, l.left, l.plotWidth);
    const rounded = Math.round(logical);
    const time = indexTime(rounded);
    const seriesData = new Map<ISeriesApi, SeriesData>();
    if (time !== null) {
      for (const s of series) {
        const d = s.lookup.get(timeSeconds(time));
        if (d) seriesData.set(s, d);
      }
    }
    return {
      point: { x, y },
      logical: rounded,
      ...(time !== null ? { time } : {}),
      paneIndex: paneAt(y),
      seriesData,
      sourceEvent,
    };
  }

  function local(e: { clientX: number; clientY: number }) {
    const r = element.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function enabled(
    setting: boolean | Record<string, boolean | undefined> | undefined,
    key: string,
  ): boolean {
    if (typeof setting === "boolean") return setting;
    return setting?.[key] !== false;
  }

  const pointers = new Map<number, { x: number; y: number }>();
  let gesture: {
    x: number;
    y: number;
    view: ViewRange;
    mode: "pan" | "price" | "separator";
    moved: boolean;
    distance: number;
    scale?: PriceScale;
    frozen?: Scale;
    pane?: number;
  } | null = null;
  let suppressClick = false;

  function begin(moved = false) {
    const p = [...pointers.values()];
    if (!p.length) {
      gesture = null;
      return;
    }
    if (p.length > 1) {
      gesture = {
        x: (p[0].x + p[1].x) / 2,
        y: (p[0].y + p[1].y) / 2,
        view: { ...view },
        mode: "pan",
        moved: true,
        distance: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y),
      };
    } else {
      gesture = { x: p[0].x, y: p[0].y, view: { ...view }, mode: "pan", moved, distance: 0 };
    }
  }

  function onDown(e: PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const p = local(e);
    const l = layout();
    if (!pointers.size) suppressClick = false;

    if (options.layout?.panes?.enableResize !== false) {
      for (let i = 1; i < panes.length; i++) {
        if (Math.abs(p.y - paneRect(panes[i]).top) <= 4) {
          pointers.set(e.pointerId, p);
          gesture = { x: p.x, y: p.y, view: { ...view }, mode: "separator", moved: false, distance: 0, pane: i };
          try { element.setPointerCapture(e.pointerId); } catch { /* pointer unavailable */ }
          return;
        }
      }
    }

    if (p.x > l.left + l.plotWidth) {
      if (!enabled(options.handleScale, "axisPressedMouseMove")) return;
      const ps = getScale("right", paneAt(p.y));
      pointers.set(e.pointerId, p);
      gesture = {
        x: p.x, y: p.y, view: { ...view }, mode: "price", moved: false, distance: 0,
        scale: ps, frozen: { ...computeScale(ps) },
      };
      try { element.setPointerCapture(e.pointerId); } catch { /* pointer unavailable */ }
      return;
    }
    if (p.y > height - axisHeight() || p.x < l.left) return;
    pointers.set(e.pointerId, p);
    begin();
  }

  function onMove(e: PointerEvent) {
    const p = local(e);
    crosshair = p;
    invalidate();
    const params = eventParams(p.x, p.y, e);
    for (const cb of moveListeners) cb(params);

    const g = gesture;
    if (!g || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, p);
    const pts = [...pointers.values()];
    const center = pts.length > 1
      ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }
      : pts[0];
    if (!g.moved && Math.hypot(center.x - g.x, center.y - g.y) < 3) return;
    g.moved = true;
    suppressClick = true;

    if (g.mode === "separator" && g.pane !== undefined) {
      const a = panes[g.pane - 1];
      const b = panes[g.pane];
      const ra = paneRect(a);
      const rb = paneRect(b);
      const combined = ra.height + rb.height;
      const nextA = Math.max(combined * 0.1, Math.min(combined * 0.9, p.y - ra.top));
      const sum = a.stretch + b.stretch;
      a.stretch = sum * nextA / combined;
      b.stretch = sum - a.stretch;
      invalidate();
      return;
    }

    if (g.mode === "price" && g.scale && g.frozen) {
      const f = g.frozen;
      const factor = Math.exp((p.y - g.y) / 150);
      const a = f.log ? Math.log(f.min) : f.min;
      const b = f.log ? Math.log(f.max) : f.max;
      const mid = (a + b) / 2;
      const half = (b - a) * factor / 2;
      g.scale.opts.autoScale = false;
      g.scale.frozen = {
        ...f,
        min: f.log ? Math.exp(mid - half) : mid - half,
        max: f.log ? Math.exp(mid + half) : mid + half,
      };
      invalidate();
      return;
    }

    if (!canPan()) return;
    const l = layout();
    const span = g.view.to - g.view.from;
    let nextSpan = span;
    if (pts.length > 1) {
      if (!enabled(options.handleScale, "pinch")) return;
      const distance = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      nextSpan = span * g.distance / distance;
    } else {
      const key = e.pointerType === "touch" ? "horzTouchDrag" : "pressedMouseMove";
      if (!enabled(options.handleScroll, key)) return;
    }
    try {
      if (!element.hasPointerCapture(e.pointerId)) element.setPointerCapture(e.pointerId);
    } catch { /* synthetic or ended pointer */ }
    const anchor = g.view.from + ((g.x - l.left) / l.plotWidth) * span;
    const from = anchor - ((center.x - l.left) / l.plotWidth) * nextSpan;
    setView({ from, to: from + nextSpan });
  }

  function onUp(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    const moved = gesture?.moved ?? false;
    pointers.delete(e.pointerId);
    try {
      if (element.hasPointerCapture(e.pointerId)) element.releasePointerCapture(e.pointerId);
    } catch { /* pointer unavailable */ }
    begin(moved);
  }

  function onLeave() {
    if (pointers.size) return;
    crosshair = null;
    invalidate();
    for (const cb of moveListeners) cb({ seriesData: new Map() });
  }

  function onClick(e: MouseEvent) {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const p = local(e);
    const l = layout();
    if (p.x < l.left || p.x > l.left + l.plotWidth || p.y > height - axisHeight()) return;
    const params = eventParams(p.x, p.y, e);
    for (const cb of clickListeners) cb(params);
  }

  function onDoubleClick(e: MouseEvent) {
    const p = local(e);
    const l = layout();
    if (p.x > l.left + l.plotWidth && enabled(options.handleScale, "axisDoubleClickReset")) {
      getScale("right", paneAt(p.y)).applyOptions({ autoScale: true });
    } else if (p.y > height - axisHeight()) {
      timeScale.fitContent();
    }
  }

  function onWheel(e: WheelEvent) {
    const p = local(e);
    const l = layout();
    if (p.x < l.left || p.x > l.left + l.plotWidth || p.y > height - axisHeight()) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
      if (!enabled(options.handleScroll, "mouseWheel")) return;
      e.preventDefault();
      const delta = (e.deltaX || e.deltaY) * unit;
      const shift = delta / l.plotWidth * (view.to - view.from);
      setView({ from: view.from + shift, to: view.to + shift });
      return;
    }
    if (!enabled(options.handleScale, "mouseWheel")) return;
    e.preventDefault();
    ensureTimeline();
    const delta = Math.max(-300, Math.min(300, e.deltaY * unit));
    setView(zoomView(view, timeline.length, Math.exp(delta * 0.002), (p.x - l.left) / l.plotWidth));
  }

  // Drawing overlays are siblings of the chart. Forward their pointer movement
  // so dragging an existing drawing continues to update its coordinates.
  const parent = host.parentElement;
  function onOverlayMove(e: PointerEvent) {
    const target = e.target;
    if (!(target instanceof Element) || element.contains(target)) return;
    if (!target.closest(".chart-overlay")) return;
    const p = local(e);
    crosshair = p;
    invalidate();
    const params = eventParams(p.x, p.y, e);
    for (const cb of moveListeners) cb(params);
  }
  function onOverlayWheel(e: WheelEvent) {
    const target = e.target;
    if (target instanceof Element && !element.contains(target) && target.closest(".chart-overlay")) {
      onWheel(e);
    }
  }

  element.addEventListener("pointerdown", onDown);
  element.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  element.addEventListener("pointerleave", onLeave);
  element.addEventListener("click", onClick);
  element.addEventListener("dblclick", onDoubleClick);
  element.addEventListener("wheel", onWheel, { passive: false });
  parent?.addEventListener("pointermove", onOverlayMove);
  parent?.addEventListener("wheel", onOverlayWheel, { passive: false });

  function resize() {
    if (disposed) return;
    const w = options.autoSize === false ? (options.width ?? host.clientWidth) : host.clientWidth;
    const h = options.autoSize === false ? (options.height ?? host.clientHeight) : host.clientHeight;
    if (w > 0 && h > 0 && (w !== width || h !== height)) {
      width = w;
      height = h;
      invalidate();
      for (const cb of sizeListeners) cb(layout().plotWidth, height - axisHeight());
    } else {
      invalidate();
    }
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const chart: IChartApi = {
    addSeries<K extends SeriesKind>(kind: K, opts?: DeepPartial<SeriesOptions>, paneIndex = 0) {
      while (panes.length <= paneIndex) makePane();
      const s: NativeSeries = {
        kind,
        pane: panes[paneIndex],
        opts: merge<SeriesOptions>({}, opts),
        points: [],
        lookup: new Map(),
        setData(data) {
          s.points = data.slice().sort((a, b) => timeSeconds(a.time) - timeSeconds(b.time));
          dataChanged(s);
        },
        update(data) {
          const t = timeSeconds(data.time);
          const last = s.points[s.points.length - 1];
          if (!last || t > timeSeconds(last.time)) s.points.push(data);
          else if (t === timeSeconds(last.time)) s.points[s.points.length - 1] = data;
          else throw new Error("Cannot update a chart point earlier than the latest point.");
          dataChanged(s);
        },
        data: () => s.points,
        applyOptions(patch) {
          merge(s.opts, patch);
          if ("displayStyle" in patch || "boxSize" in patch) s.priceChart = undefined;
          invalidate();
        },
        options: () => s.opts,
        priceToCoordinate(price) {
          return toY(computeScale(seriesScale(s)), price);
        },
        coordinateToPrice(coordinate) {
          return Number.isFinite(coordinate) ? fromY(computeScale(seriesScale(s)), coordinate) : null;
        },
        getPane: () => s.pane,
      };
      series.push(s);
      invalidate(true);
      return s as ISeriesApi<K>;
    },
    removeSeries(s) {
      const i = series.indexOf(s as NativeSeries);
      if (i >= 0) series.splice(i, 1);
      invalidate(true);
    },
    remove() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      element.removeEventListener("pointerleave", onLeave);
      element.removeEventListener("click", onClick);
      element.removeEventListener("dblclick", onDoubleClick);
      element.removeEventListener("wheel", onWheel);
      parent?.removeEventListener("pointermove", onOverlayMove);
      parent?.removeEventListener("wheel", onOverlayWheel);
      logicalListeners.clear();
      timeListeners.clear();
      sizeListeners.clear();
      clickListeners.clear();
      moveListeners.clear();
      series.length = 0;
      element.remove();
    },
    chartElement: () => element,
    timeScale: () => timeScale,
    priceScale: (id = "right", paneIndex = 0) => getScale(id, paneIndex),
    panes: () => panes.slice(),
    addPane() {
      const pane = makePane();
      invalidate();
      return pane;
    },
    removePane(index) {
      if (index <= 0 || index >= panes.length) return;
      const [pane] = panes.splice(index, 1);
      for (let i = series.length - 1; i >= 0; i--) {
        if (series[i].pane === pane) series.splice(i, 1);
      }
      scales.delete(pane);
      invalidate(true);
    },
    applyOptions(patch) {
      merge(options, patch);
      if (patch.rightPriceScale) {
        merge(getScale("right", 0).opts, patch.rightPriceScale);
      }
      invalidate();
    },
    options: () => options,
    subscribeClick: (cb) => { clickListeners.add(cb); },
    unsubscribeClick: (cb) => { clickListeners.delete(cb); },
    subscribeCrosshairMove: (cb) => { moveListeners.add(cb); },
    unsubscribeCrosshairMove: (cb) => { moveListeners.delete(cb); },
    setCrosshairPosition(price, time, s) {
      const x = timeScale.timeToCoordinate(time);
      const y = s.priceToCoordinate(price);
      crosshair = x !== null && y !== null ? { x, y, anchor: { price, time, series: s } } : null;
      invalidate();
    },
    clearCrosshairPosition() {
      crosshair = null;
      invalidate();
    },
  };
  const unregister = registerChartConverter(element, (clientY) => {
    const y = clientY - element.getBoundingClientRect().top;
    const main = series.find((s) => s.pane === panes[0] && s.opts.visible !== false &&
      (s.opts.priceScaleId || "right") === "right");
    if (!main || disposed) return null;
    const rect = paneRect(main.pane);
    const clamped = Math.max(rect.top, Math.min(rect.top + rect.height, y));
    return main.coordinateToPrice(clamped);
  });
  const unregisterNavigator = registerChartNavigator(element, (index, count) => {
    if (disposed) return;
    ensureTimeline();
    if (!timeline.length) return;
    const target = timeline.length === count || count <= 1
      ? index
      : Math.round(index * (timeline.length - 1) / (count - 1));
    if (target >= view.from && target <= view.to) return;
    const span = view.to - view.from;
    setView({ from: target - span / 2, to: target + span / 2 });
  });
  const unregisterTimeNavigator = registerChartTimeNavigator(element, (time, step) => {
    if (disposed) return false;
    ensureTimeline();
    let index = lowerBound(timeline.map(timeSeconds), time);
    if (timeline[index] === undefined || timeSeconds(timeline[index]!) > time) index--;
    if (index < 0 || time >= timeSeconds(timeline[index]!) + step) return false;
    const span = view.to - view.from;
    // Keep the marker and its label away from the edges of the plot.
    if (index < view.from + span * 0.08 || index > view.to - span * 0.3) {
      setView({ from: index - span * 0.5, to: index + span * 0.5 });
    }
    return true;
  });
  const unregisterTimeLocator = registerChartTimeLocator(element, (clientX, count) => {
    if (disposed || count <= 0) return null;
    ensureTimeline();
    if (!timeline.length) return null;
    const x = clientX - element.getBoundingClientRect().left;
    const l = layout();
    if (x < l.left || x > l.left + l.plotWidth) return null;
    const logical = Math.max(0, Math.min(timeline.length - 1, chartIndex(x, view, l.left, l.plotWidth)));
    const index = timeline.length === count || timeline.length <= 1
      ? logical
      : logical * (count - 1) / (timeline.length - 1);
    return Math.max(0, Math.min(count - 1, Math.round(index)));
  });
  const removeChart = chart.remove;
  chart.remove = () => {
    unregister();
    unregisterNavigator();
    unregisterTimeNavigator();
    unregisterTimeLocator();
    removeChart();
  };
  return chart;
}
