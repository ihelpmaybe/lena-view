import type { LenaChartProps } from "lena-view/chart";
import { generateBars, type Bar } from "lena-view/data";

/** Fixed timestamps keep the examples reproducible. */
export function demoBars(seed = 100, salt = 0, step = 3600): Bar[] {
  const start = 1_700_000_000 - (1_700_000_000 % step);
  return generateBars(seed, 300, step, salt).map((bar, index) => ({
    ...bar,
    time: (start + index * step) as Bar["time"],
  }));
}

export const bars = demoBars();

export const chartDefaults = {
  bars,
  symbol: "DEMO",
  interval: "1H",
  chartStyle: "candles",
  indicators: [],
  logScale: false,
  pctScale: false,
  invertScale: false,
  autoScale: true,
  tool: "cursor",
  drawings: [],
  chartTimeZone: "UTC",
} satisfies LenaChartProps;
