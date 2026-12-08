/** Named indicator bundles for the desk catalog (reuse catalog display names). */

import type { ActiveIndicator } from "../chart/types";
import {
  defaultPeriod,
  defaultPeriod2,
  defaultSignalPeriod,
  defaultStdDev,
} from "./indicatorMeta";

export type IndicatorPreset = {
  id: string;
  label: string;
  blurb: string;
  /** Names must match `INDICATORS` catalog entries exactly. */
  names: string[];
};

export const INDICATOR_PRESETS: IndicatorPreset[] = [
  {
    id: "momentum",
    label: "Momentum pack",
    blurb: "RSI, MACD, and Stochastic — separate panes.",
    names: ["RSI", "MACD", "Stochastic"],
  },
  {
    id: "volatility",
    label: "Volatility pack",
    blurb: "Bollinger Bands overlay plus ATR pane.",
    names: ["Bollinger Bands", "ATR"],
  },
  {
    id: "channels",
    label: "Channel pack",
    blurb: "Donchian and Keltner overlays on price.",
    names: ["Donchian Channels", "Keltner Channels"],
  },
  {
    id: "cloud-trend",
    label: "Cloud / SAR",
    blurb: "Ichimoku Cloud plus Parabolic SAR dots.",
    names: ["Ichimoku Cloud", "Parabolic SAR"],
  },
  {
    id: "trend-strength",
    label: "Trend strength",
    blurb: "ADX with Williams %R oscillator.",
    names: ["ADX", "Williams %R"],
  },
];

function separatePane(name: string): boolean {
  return /RSI|MACD|Stochastic|Volume|ATR|ADX|CCI|OBV|MFI|Money Flow Index|Awesome|Williams|Fisher|Momentum|Chaikin|Ultimate/i.test(
    name,
  );
}

export function activeIndicatorFromName(name: string): ActiveIndicator {
  const periodMatch = Number(name.match(/\d+/)?.[0]);
  const period = periodMatch > 0 ? periodMatch : defaultPeriod(name);
  return {
    id: `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    pane: separatePane(name) ? "separate" : "overlay",
    visible: true,
    period,
    period2: defaultPeriod2(name),
    signalPeriod: defaultSignalPeriod(name),
    stdDev: defaultStdDev(name),
  };
}