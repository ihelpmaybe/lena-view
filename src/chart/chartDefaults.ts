import {
  ColorType,
  CrosshairMode,
  type ChartOptions,
  type DeepPartial,
} from "lightweight-charts";
import { LENA_THEME_TOKENS } from "../styles/themeTokens";

/**
 * Shared LW Charts chrome — grid, price scale, time/date axis, crosshair.
 * Import this when embedding Lena View so your app gets the same look without
 * copying createChart options.
 */
export const LENA_CHART_DEFAULTS: DeepPartial<ChartOptions> = {
  autoSize: true,
  layout: {
    background: { type: ColorType.Solid, color: LENA_THEME_TOKENS.bg },
    textColor: LENA_THEME_TOKENS.inkMuted,
    fontSize: 11,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif',
    attributionLogo: true,
    panes: {
      enableResize: true,
      separatorColor: LENA_THEME_TOKENS.line,
      separatorHoverColor: LENA_THEME_TOKENS.crosshair,
    },
  },
  grid: {
    vertLines: { color: LENA_THEME_TOKENS.chartGrid },
    horzLines: { color: LENA_THEME_TOKENS.chartGrid },
  },
  crosshair: {
    mode: CrosshairMode.Normal,
    vertLine: {
      color: LENA_THEME_TOKENS.crosshair,
      width: 1,
      style: 3,
      labelBackgroundColor: LENA_THEME_TOKENS.accent,
    },
    horzLine: {
      color: LENA_THEME_TOKENS.crosshair,
      width: 1,
      style: 3,
      labelBackgroundColor: LENA_THEME_TOKENS.accent,
    },
  },
  rightPriceScale: {
    borderColor: LENA_THEME_TOKENS.line,
    scaleMargins: { top: 0.05, bottom: 0.08 },
  },
  timeScale: {
    borderColor: LENA_THEME_TOKENS.line,
    timeVisible: true,
    secondsVisible: false,
    rightOffset: 8,
    minBarSpacing: 0.5,
  },
  handleScroll: {
    mouseWheel: true,
    pressedMouseMove: true,
    horzTouchDrag: true,
    vertTouchDrag: true,
  },
  handleScale: {
    mouseWheel: true,
    pinch: true,
    axisPressedMouseMove: true,
    axisDoubleClickReset: true,
  },
};

export function mergeChartOptions(
  ...layers: Array<DeepPartial<ChartOptions> | undefined>
): DeepPartial<ChartOptions> {
  const out: DeepPartial<ChartOptions> = {};
  for (const layer of layers) {
    if (!layer) continue;
    deepMerge(out as Record<string, unknown>, layer as Record<string, unknown>);
  }
  return out;
}

function deepMerge(target: Record<string, unknown>, src: Record<string, unknown>) {
  for (const [k, v] of Object.entries(src)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const cur = target[k];
      const base =
        cur && typeof cur === "object" && !Array.isArray(cur)
          ? (cur as Record<string, unknown>)
          : {};
      target[k] = base;
      deepMerge(base, v as Record<string, unknown>);
    } else {
      target[k] = v;
    }
  }
}
