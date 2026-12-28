import type { IChartApi } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import type { ActiveIndicator } from "./types";
import {
  precomputeWorkerIndicators,
  type IndicatorPrecompute,
} from "../lib/indicatorPrecompute";
import type { ExtraSeries } from "./rebuildSeriesMain";
import {
  attachMovingAverageOverlay,
  attachOverlayIndicator,
} from "./rebuildSeriesOverlays";
import { attachOscillatorIndicator } from "./rebuildSeriesOscillators";

export { precomputeWorkerIndicators, type IndicatorPrecompute };

/** Attach all visible non-volume overlay, oscillator, and moving-average series. */
export function buildIndicatorSeries(
  chart: IChartApi,
  bars: Bar[],
  active: readonly ActiveIndicator[],
  extras: ExtraSeries[],
  indicatorPre?: IndicatorPrecompute,
): void {
  let pane = 0;
  const nextScaleId = (prefix: string) => `${prefix}-${pane++}`;
  for (const ind of active) {
    if (/^volume$/i.test(ind.name)) continue;
    if (attachOverlayIndicator(chart, bars, ind, extras, indicatorPre)) continue;
    if (attachOscillatorIndicator(chart, bars, ind, extras, nextScaleId, indicatorPre)) {
      continue;
    }
    attachMovingAverageOverlay(chart, bars, ind, extras, indicatorPre);
  }
}
