import { useEffect, useRef } from "react";
import { intervalToSeconds } from "../data/ohlc";
import { prepareMainBars } from "./chartStyleSeries";
import { mapBarsForSessionBreaks } from "./sessionBreaks";
import { patchMainSeriesStyle } from "./patchMainSeriesStyle";
import {
  disposeSeriesBundle,
  hasNonVolumeIndicators,
  loadIndicatorSeriesModule,
  reportIndicatorError,
  rebuildSeries,
  restyleMainSeries,
  type IndicatorSeriesModule,
} from "./rebuildSeries";
import type { IndicatorPrecompute } from "./rebuildSeriesIndicators";
import {
  computeOhlcChangePct,
  sanitizeOhlcBars,
} from "./rebuildSeriesSanitize";
import { applyDefaultViewportToChart } from "./lenaChartHints";
import { useViewportPersistence } from "./viewportPersistence";
import type { LenaChartRefs } from "./lenaChartTypes";
import type { LenaChartProps } from "./types";

type SeriesSyncParams = {
  ready: boolean;
  props: LenaChartProps;
  refs: LenaChartRefs;
  sessionBreaks: boolean;
  bumpViewTick: () => void;
};

/**
 * Synchronizes series teardown, lazy indicator chunk + worker precompute + full rebuild,
 * and fast in-place style toggles without race conditions across rapid switches.
 */
export function useChartSeriesSync({
  ready,
  props,
  refs,
  sessionBreaks,
  bumpViewTick,
}: SeriesSyncParams): void {
  const viewportKeyRef = useRef("");
  const viewport = useViewportPersistence(ready, refs);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const indicatorRebuildSeqRef = useRef(0);
  const prevStyleRef = useRef(props.chartStyle);
  const styleBootSkipRef = useRef(true);
  const compareSymbolsKey = (props.compareSymbols ?? []).join("\u0000");

  // Drop native canvas series when feed clears and cancel any in-flight async rebuild.
  useEffect(() => {
    if (!ready || !refs.chartRef.current) return;
    if (props.bars.length) return;
    indicatorRebuildSeqRef.current += 1;
    disposeSeriesBundle(refs.chartRef.current, {
      main: refs.mainRef.current ?? undefined,
      vol: refs.volRef.current ?? undefined,
      extras: refs.extraRefs.current,
    });
    refs.mainRef.current = null;
    refs.volRef.current = null;
    refs.extraRefs.current = [];
    refs.displayBarsRef.current = [];
    viewportKeyRef.current = "";
    bumpViewTick();
  }, [ready, props.bars.length, props.symbol, props.interval, refs, bumpViewTick]);

  // Rebuild volume / indicators / compare when data identity changes (not pure style).
  useEffect(() => {
    if (!ready || !refs.chartRef.current || !props.bars.length) return;
    const chart = refs.chartRef.current;
    const seq = ++indicatorRebuildSeqRef.current;
    let cancelled = false;

    const isStale = () =>
      cancelled ||
      seq !== indicatorRebuildSeqRef.current ||
      !refs.mountedRef.current ||
      refs.chartRef.current !== chart;

    const runSeriesRebuild = async () => {
      const stepSec = intervalToSeconds(props.interval);
      const cleanRaw = sanitizeOhlcBars(props.bars);
      if (!cleanRaw.length) {
        if (isStale()) return;
        disposeSeriesBundle(chart, {
          main: refs.mainRef.current ?? undefined,
          vol: refs.volRef.current ?? undefined,
          extras: refs.extraRefs.current,
        });
        refs.mainRef.current = null;
        refs.volRef.current = null;
        refs.extraRefs.current = [];
        refs.displayBarsRef.current = [];
        viewportKeyRef.current = "";
        bumpViewTick();
        return;
      }

      const mappedDisplayBars = mapBarsForSessionBreaks(cleanRaw, stepSec, sessionBreaks, props.symbol);
      const needsIndicators = hasNonVolumeIndicators(props.indicators);
      let indicatorModule: IndicatorSeriesModule | undefined;
      let indicatorPre: IndicatorPrecompute | undefined;
      const precomputeStyle = refs.propsRef.current.chartStyle;

      if (needsIndicators) {
        try {
          indicatorModule = await loadIndicatorSeriesModule();
          if (isStale()) return;
          const preBars = sanitizeOhlcBars(prepareMainBars(mappedDisplayBars, precomputeStyle));
          indicatorPre = await indicatorModule.precomputeWorkerIndicators(
            preBars,
            props.indicators,
          );
        } catch (error) {
          /* Continue rendering main, volume, and compare series, and report the failure. */
          if (!isStale()) reportIndicatorError(error);
        }
      }

      if (isStale()) return;

      const latest = refs.propsRef.current;
      const latestStyle = latest.chartStyle;
      refs.displayBarsRef.current = mappedDisplayBars;

      const persistence = viewportRef.current;
      persistence.suspended.current = true;
      const bundle = rebuildSeries(
        chart,
        {
          ...latest,
          bars: cleanRaw,
          chartStyle: latestStyle,
          indicators: props.indicators,
          compareBars: props.compareBars,
          compareSymbols: props.compareSymbols,
          symbol: props.symbol,
          interval: props.interval,
          sessionBreaks,
          indicatorPre: latestStyle === precomputeStyle ? indicatorPre : undefined,
          indicatorModule,
        },
        {
          main: refs.mainRef.current ?? undefined,
          vol: refs.volRef.current ?? undefined,
          extras: refs.extraRefs.current,
        },
      );

      refs.mainRef.current = bundle.main;
      refs.volRef.current = bundle.vol;
      refs.extraRefs.current = bundle.extras;
      prevStyleRef.current = latestStyle;

      const showPriceLine = refs.lastPriceLineRef.current;
      bundle.main.applyOptions({
        lastValueVisible: showPriceLine,
        priceLineVisible: showPriceLine,
      });

      const vk = `${props.symbol}\u0000${props.interval}\u0000${latest.persistViewport ?? ""}`;
      try {
        if (viewportKeyRef.current !== vk) {
          viewportKeyRef.current = vk;
          persistence.restore(chart, () => applyDefaultViewportToChart(chart, cleanRaw.length));
        }
      } finally {
        persistence.suspended.current = false;
      }
      bumpViewTick();

      const display = sanitizeOhlcBars(prepareMainBars(mappedDisplayBars, latestStyle));
      const last = display[display.length - 1];
      const prev = display[display.length - 2] ?? last;
      if (last) {
        latest.onOhlc?.({
          o: last.open,
          h: last.high,
          l: last.low,
          c: last.close,
          v: last.volume,
          chg: computeOhlcChangePct(last.close, prev.close),
        });
      }
    };

    void runSeriesRebuild();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ready,
    props.bars,
    props.indicators,
    props.compareBars,
    compareSymbolsKey,
    props.symbol,
    props.interval,
    props.persistViewport,
    sessionBreaks,
  ]);

  // Pure chart-style toggle: swap main series only (keep vol + indicators + compare).
  useEffect(() => {
    if (styleBootSkipRef.current) {
      styleBootSkipRef.current = false;
      return;
    }
    const chart = refs.chartRef.current;
    if (!ready || !chart || !props.bars.length || !refs.mainRef.current) return;
    const stepSec = intervalToSeconds(props.interval);
    const cleanRaw = sanitizeOhlcBars(props.bars);
    if (!cleanRaw.length) return;
    const mapped = mapBarsForSessionBreaks(cleanRaw, stepSec, sessionBreaks, props.symbol);
    refs.displayBarsRef.current = mapped;

    const prevStyle = prevStyleRef.current;
    const patched = patchMainSeriesStyle(
      chart,
      refs.mainRef.current,
      mapped,
      prevStyle,
      props.chartStyle,
    );
    const main =
      patched ??
      restyleMainSeries(
        chart,
        { bars: cleanRaw, chartStyle: props.chartStyle, interval: props.interval, sessionBreaks, symbol: props.symbol },
        refs.mainRef.current,
      );
    refs.mainRef.current = main;
    prevStyleRef.current = props.chartStyle;
    const showPriceLine = refs.lastPriceLineRef.current;
    main.applyOptions({
      lastValueVisible: showPriceLine,
      priceLineVisible: showPriceLine,
    });
    bumpViewTick();

    const display = sanitizeOhlcBars(prepareMainBars(mapped, props.chartStyle));
    const last = display[display.length - 1];
    const prev = display[display.length - 2] ?? last;
    if (last) {
      refs.propsRef.current.onOhlc?.({
        o: last.open,
        h: last.high,
        l: last.low,
        c: last.close,
        v: last.volume,
        chg: computeOhlcChangePct(last.close, prev.close),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.chartStyle]);
}
