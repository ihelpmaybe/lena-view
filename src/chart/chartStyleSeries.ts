import type { CandlestickSeriesOptions, DeepPartial } from "./canvasChart";
import type { Bar } from "../data/ohlc.ts";
import { toHeikinAshi } from "../data/ohlc.ts";
import type { ChartStyleId } from "../data/markets.ts";
import { LENA_THEME_TOKENS } from "../styles/themeTokens.ts";
import { isCustomChartStyle, type CustomChartStyle } from "./priceBasedCharts.ts";

/** native canvas renderer series family used for the main pane. */
export type MainSeriesKind = "bar" | "line" | "area" | "baseline" | "candlestick" | CustomChartStyle;

/** Retained for API compatibility; all chart styles now have native rendering. */
export const CANDLE_FALLBACK_STYLES: readonly ChartStyleId[] = [];

export function mainSeriesKind(style: ChartStyleId): MainSeriesKind {
  if (isCustomChartStyle(style)) return style;
  if (style === "bars" || style === "hlc") return "bar";
  if (style === "line" || style === "lineMarkers" || style === "step") return "line";
  if (style === "area") return "area";
  if (style === "baseline") return "baseline";
  return "candlestick";
}

/** Main series live updates use `{ time, value: close }` instead of OHLC patches. */
export function usesClosePointUpdate(style: ChartStyleId): boolean {
  const k = mainSeriesKind(style);
  return k === "line" || k === "area" || k === "baseline";
}

/** Bars shown on the main series (HA transform when style is Heikin Ashi). */
export function prepareMainBars(bars: Bar[], style: ChartStyleId): Bar[] {
  if (!bars.length) return bars;
  if (style === "heikin") return toHeikinAshi(bars);
  return bars;
}

export function candlestickSeriesOptions(style: ChartStyleId): DeepPartial<CandlestickSeriesOptions> {
  const up = LENA_THEME_TOKENS.up;
  const dn = LENA_THEME_TOKENS.down;
  const hollow = style === "hollow";
  return {
    upColor: hollow ? LENA_THEME_TOKENS.bg : up,
    downColor: dn,
    borderUpColor: up,
    borderDownColor: dn,
    wickUpColor: up,
    wickDownColor: dn,
  };
}

/** Parity: every HA bar encloses open/close inside high/low. */
export function heikinAshiInvariants(bars: Bar[]): boolean {
  return bars.every(
    (b) =>
      Number.isFinite(b.open) &&
      Number.isFinite(b.high) &&
      Number.isFinite(b.low) &&
      Number.isFinite(b.close) &&
      b.high >= b.open &&
      b.high >= b.close &&
      b.low <= b.open &&
      b.low <= b.close &&
      b.high >= b.low,
  );
}