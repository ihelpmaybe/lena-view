import { useEffect, useRef } from "react";
import { intervalToSeconds } from "../data/ohlc";
import { prepareMainBars } from "./chartStyleSeries";
import { mapBarsForSessionBreaks } from "./sessionBreaks";
import { patchMainSeriesStyle } from "./patchMainSeriesStyle";
import {
  disposeSeriesBundle,
  rebuildSeries,
  restyleMainSeries,
} from "./rebuildSeries";
import {
  computeOhlcChangePct,
  sanitizeOhlcBars,
} from "./rebuildSeriesSanitize";
import { precomputeWorkerIndicators } from "../lib/indicatorPrecompute";
import { applyDefaultViewportToChart } from "./lenaChartHints";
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
 * Synchronizes series teardown, async worker indicator precompute + full rebuild,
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
  const indicatorRebuildSeqRef = useRef(0);
  const prevStyleRef = useRef(props.chartStyle);
  const styleBootSkipRef = useRef(true);

  // Drop LW series when feed clears and cancel any in-flight async rebuild.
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
    viewportKeyRef.current = `${props.symbol}\u0000${props.interval}`;
    bumpViewTick();
  }, [ready, props.bars.length, props.symbol, props.interval, refs, bumpViewTick]);

  // Rebuild volume / indicators / compare when data identity changes (not pure style).
  useEffect(() => {
    if (!ready || !refs.chartRef.current || !props.bars.length) return;
    const chart = refs.chartRef.current;
    const seq = ++indicatorRebuildSeqRef.current;
    let cancelled = false;

    (async () => {
      const stepSec = intervalToSeconds(props.interval);
      const cleanRaw = sanitizeOhlcBars(props.bars);
      if (!cleanRaw.length) {
        if (
          cancelled ||
          seq !== indicatorRebuildSeqRef.current ||
          refs.chartRef.current !== chart
        ) {
          return;
        }
        disposeSeriesBundle(chart, {
          main: refs.mainRef.current ?? undefined,
          vol: refs.volRef.current ?? undefined,
          extras: refs.extraRefs.current,
        });
        refs.mainRef.current = null;
        refs.volRef.current = null;
        refs.extraRefs.current = [];
        refs.displayBarsRef.current = [];
        bumpViewTick();
        return;
      }

      const mappedDisplayBars = mapBarsForSessionBreaks(cleanRaw, stepSec, sessionBreaks);
      const indicatorPre = await precomputeWorkerIndicators(mappedDisplayBars, props.indicators);
      if (
        cancelled ||
        seq !== indicatorRebuildSeqRef.current ||
        !refs.mountedRef.current ||
        refs.chartRef.current !== chart
      ) {
        return;
      }

      const latest = refs.propsRef.current;
      const latestStyle = latest.chartStyle;
      refs.displayBarsRef.current = mappedDisplayBars;

      const bundle = rebuildSeries(
        chart,
        {
          ...latest,
          bars: cleanRaw,
          chartStyle: latestStyle,
          indicators: props.indicators,
          compareBars: props.compareBars,
          symbol: props.symbol,
          interval: props.interval,
          sessionBreaks,
          indicatorPre,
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

      const vk = `${props.symbol}\u0000${props.interval}`;
      if (viewportKeyRef.current !== vk) {
        viewportKeyRef.current = vk;
        applyDefaultViewportToChart(chart, cleanRaw.length);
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
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ready,
    props.bars,
    props.indicators,
    props.compareBars,
    props.symbol,
    props.interval,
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
    const mapped = mapBarsForSessionBreaks(cleanRaw, stepSec, sessionBreaks);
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
        { bars: cleanRaw, chartStyle: props.chartStyle, interval: props.interval, sessionBreaks },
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.chartStyle]);
}
