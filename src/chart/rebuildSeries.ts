import { LineSeries, type IChartApi, type ISeriesApi } from "./canvasChart";
import { prepareMainBars } from "./chartStyleSeries";
import { applyComparePriceScale } from "./compareSeries";
import { symbolColor } from "../lib/symbolColor";
import type { ActiveIndicator, LenaChartProps } from "./types";
import { intervalToSeconds } from "../data/ohlc";
import { mapBarsForSessionBreaks } from "./sessionBreaks";
import { syncVolumePane } from "./volumePane";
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
  safeComparePercentLineData,
  sanitizeOhlcBars,
} from "./rebuildSeriesSanitize";
import type { IndicatorPrecompute } from "./rebuildSeriesIndicators";

export type { ExtraSeries, MainSeries, SeriesBundle };
export { disposeSeriesBundle };

export type IndicatorSeriesModule = typeof import("./rebuildSeriesIndicators");

let cachedIndicatorModule: IndicatorSeriesModule | null = null;
let indicatorModulePromise: Promise<IndicatorSeriesModule> | null = null;

/** Lazily load and cache indicator math + worker precompute outside the sync chart chunk. */
export function loadIndicatorSeriesModule(): Promise<IndicatorSeriesModule> {
  if (cachedIndicatorModule) return Promise.resolve(cachedIndicatorModule);
  if (!indicatorModulePromise) {
    indicatorModulePromise = import("./rebuildSeriesIndicators")
      .then((mod) => {
        cachedIndicatorModule = mod;
        return mod;
      })
      .catch((err) => {
        indicatorModulePromise = null;
        throw err;
      });
  }
  return indicatorModulePromise;
}

export function reportIndicatorError(error: unknown): void {
  if (typeof window === "undefined") return;
  const message = error instanceof Error ? error.message : String(error);
  window.dispatchEvent(new CustomEvent("lena-indicator-error", { detail: message }));
}

/** True when any visible indicator requires the lazy indicator math module. */
export function hasNonVolumeIndicators(
  indicators: readonly Pick<ActiveIndicator, "name" | "visible">[],
): boolean {
  return indicators.some((i) => i.visible !== false && !/^volume$/i.test(i.name));
}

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
  > & {
    sessionBreaks?: boolean;
    indicatorPre?: IndicatorPrecompute;
    indicatorModule?: Pick<IndicatorSeriesModule, "buildIndicatorSeries"> | null;
  },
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
  const spaced = mapBarsForSessionBreaks(cleanRaw, stepSec, sessionBreaks, p.symbol);
  const bars = sanitizeOhlcBars(prepareMainBars(spaced, style));

  let main: MainSeries | null = null;
  let vol: ISeriesApi<"Histogram"> | null = null;
  const extras: ExtraSeries[] = [];

  try {
    main = createMainSeries(chart, bars, style);

    if (showVolume && volPaneIndex != null) {
      vol = attachVolumeSeries(chart, bars, volPaneIndex);
    }

    const indMod = p.indicatorModule ?? cachedIndicatorModule;
    if (hasNonVolumeIndicators(active)) {
      if (indMod) {
        indMod.buildIndicatorSeries(chart, bars, active, extras, p.indicatorPre);
      } else {
        void loadIndicatorSeriesModule().catch((error: unknown) => {
          reportIndicatorError(error);
        });
      }
    }

    let attachedCompareCount = 0;
    (p.compareBars ?? []).forEach((cmp, idx) => {
      const displayTimes = new Map<number, (typeof cleanRaw)[number]["time"]>();
      cleanRaw.forEach((bar, index) => {
        const mapped = spaced[index];
        if (mapped) displayTimes.set(Number(bar.time), mapped.time);
      });
      const lineData = safeComparePercentLineData(cleanRaw, cmp).flatMap((point) => {
        const time = displayTimes.get(Number(point.time));
        return time === undefined ? [] : [{ ...point, time }];
      });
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
  p: Pick<LenaChartProps, "bars" | "chartStyle" | "interval"> & { sessionBreaks?: boolean; symbol?: string },
  prevMain: MainSeries | null,
): MainSeries {
  killSeries(chart, prevMain);
  const style = p.chartStyle;
  const stepSec = intervalToSeconds(p.interval);
  const cleanRaw = sanitizeOhlcBars(p.bars);
  const spaced = mapBarsForSessionBreaks(cleanRaw, stepSec, p.sessionBreaks ?? false, p.symbol);
  const bars = sanitizeOhlcBars(prepareMainBars(spaced, style));
  return createMainSeries(chart, bars, style);
}
