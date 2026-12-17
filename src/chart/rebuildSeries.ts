import { LineSeries, type IChartApi, type ISeriesApi } from "lightweight-charts";
import { prepareMainBars } from "./chartStyleSeries";
import { applyComparePriceScale } from "./compareSeries";
import { symbolColor } from "../lib/symbolColor";
import type { LenaChartProps } from "./types";
import { intervalToSeconds } from "../data/ohlc";
import { mapBarsForSessionBreaks } from "./sessionBreaks";
import { syncVolumePane } from "./volumePane";
import type { IndicatorPrecompute } from "../lib/indicatorPrecompute";
import {
  attachVolumeSeries,
  createMainSeries,
  disposeSeriesBundle,
  killSeries,
  type ExtraSeries,
  type MainSeries,
  type SeriesBundle,
} from "./rebuildSeriesMain";
import {
  attachMovingAverageOverlay,
  attachOverlayIndicator,
} from "./rebuildSeriesOverlays";
import { attachOscillatorIndicator } from "./rebuildSeriesOscillators";
import {
  safeComparePercentLineData,
  sanitizeOhlcBars,
} from "./rebuildSeriesSanitize";

export type { ExtraSeries, MainSeries, SeriesBundle };
export { disposeSeriesBundle };

/** Build main + indicator + compare series onto an existing chart. */
export function rebuildSeries(
  chart: IChartApi,
  p: Pick<
    LenaChartProps,
    | "bars"
    | "chartStyle"
    | "indicators"
    | "compareBars"
    | "compareSymbols"
    | "symbol"
    | "interval"
    | "pctScale"
    | "invertScale"
    | "autoScale"
    | "compareDualAxis"
  > & { sessionBreaks?: boolean; indicatorPre?: IndicatorPrecompute },
  prev?: Partial<SeriesBundle> | null,
): SeriesBundle {
  if (prev) disposeSeriesBundle(chart, prev);

  const active = p.indicators.filter((i) => i.visible !== false);
  const showVolume = active.some((i) => /^volume$/i.test(i.name));
  const volPaneIndex = syncVolumePane(chart, showVolume, p.symbol);

  const style = p.chartStyle;
  const stepSec = intervalToSeconds(p.interval);
  const sessionBreaks = p.sessionBreaks ?? false;
  const cleanRaw = sanitizeOhlcBars(p.bars);
  const spaced = mapBarsForSessionBreaks(cleanRaw, stepSec, sessionBreaks);
  const bars = sanitizeOhlcBars(prepareMainBars(spaced, style));

  let main: MainSeries | null = null;
  let vol: ISeriesApi<"Histogram"> | null = null;
  const extras: ExtraSeries[] = [];

  try {
    main = createMainSeries(chart, bars, style);

    if (showVolume && volPaneIndex != null) {
      vol = attachVolumeSeries(chart, bars, volPaneIndex);
    }

    let pane = 0;
    const nextScaleId = (prefix: string) => `${prefix}-${pane++}`;
    for (const ind of active) {
      if (/^volume$/i.test(ind.name)) continue;
      if (attachOverlayIndicator(chart, bars, ind, extras)) continue;
      if (attachOscillatorIndicator(chart, bars, ind, extras, nextScaleId, p.indicatorPre)) {
        continue;
      }
      attachMovingAverageOverlay(chart, bars, ind, extras);
    }

    let attachedCompareCount = 0;
    (p.compareBars ?? []).forEach((cmp, idx) => {
      const lineData = safeComparePercentLineData(bars, cmp);
      if (!lineData.length) return;
      const sym = p.compareSymbols?.[idx] ?? `compare-${idx}`;
      const line = chart.addSeries(LineSeries, {
        color: symbolColor(sym, "compare"),
        lineWidth: 2,
        priceScaleId: "compare",
        priceLineVisible: false,
        title: sym,
      });
      line.setData(lineData);
      extras.push(line);
      attachedCompareCount++;
    });

    const hasCompare = attachedCompareCount > 0;
    if (hasCompare) {
      applyComparePriceScale(chart, {
        pctScale: p.pctScale ?? false,
        hasCompare: true,
        invertScale: p.invertScale,
        autoScale: p.autoScale,
        dualAxis: p.compareDualAxis ?? false,
      });
    } else {
      try {
        chart.priceScale("compare").applyOptions({ visible: false, borderVisible: false });
      } catch {
        /* compare price scale not created */
      }
    }

    return { main, vol, extras };
  } catch (err) {
    disposeSeriesBundle(chart, { main: main ?? undefined, vol, extras });
    throw err;
  }
}

/**
 * Replace only the main pane series (chart style toggle).
 * Keeps volume + indicator + compare extras so pure style swaps avoid a full rebuild.
 */
export function restyleMainSeries(
  chart: IChartApi,
  p: Pick<LenaChartProps, "bars" | "chartStyle" | "interval"> & { sessionBreaks?: boolean },
  prevMain: MainSeries | null,
): MainSeries {
  killSeries(chart, prevMain);
  const style = p.chartStyle;
  const stepSec = intervalToSeconds(p.interval);
  const cleanRaw = sanitizeOhlcBars(p.bars);
  const spaced = mapBarsForSessionBreaks(cleanRaw, stepSec, p.sessionBreaks ?? false);
  const bars = sanitizeOhlcBars(prepareMainBars(spaced, style));
  return createMainSeries(chart, bars, style);
}
