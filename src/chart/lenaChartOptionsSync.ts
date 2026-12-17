import { useEffect, useRef } from "react";
import { CrosshairMode, PriceScaleMode, type ISeriesApi } from "lightweight-charts";
import { intervalToSeconds } from "../data/ohlc";
import { prepareMainBars, usesClosePointUpdate } from "./chartStyleSeries";
import { mapBarsForSessionBreaks } from "./sessionBreaks";
import { applyComparePriceScale } from "./compareSeries";
import { computeOhlcChangePct, sanitizeOhlcBars } from "./rebuildSeriesSanitize";
import { loadScalePrefs, persistScalePrefs } from "./scalePrefs";
import { localizationForTimezone } from "../lib/chartLocalization";
import type { ChartTimezone } from "../lib/deskPrefs";
import type { VolumeProfileMode } from "../lib/volumeProfile";
import type { LenaChartRefs } from "./lenaChartTypes";
import type { LenaChartProps } from "./types";

type OptionsSyncParams = {
  ready: boolean;
  props: LenaChartProps;
  refs: LenaChartRefs;
  viewTick: number;
  crosshair: boolean;
  lastPriceLine: boolean;
  sessionBreaks: boolean;
  volumeProfileMode: VolumeProfileMode;
  vpFromTime: number | undefined;
  vpToTime: number | undefined;
  vpAnchorTime: number | undefined;
  setCrosshair: (v: boolean) => void;
  setLastPriceLine: (v: boolean) => void;
  setSessionBreaks: (v: boolean) => void;
  setVolumeProfileMode: (v: VolumeProfileMode) => void;
  setVpFromTime: (v: number | undefined) => void;
  setVpToTime: (v: number | undefined) => void;
  setVpAnchorTime: (v: number | undefined) => void;
  setRange: (v: string) => void;
  bumpViewTick: () => void;
};

/**
 * Keeps scale preferences, crosshair/price-line/scale/timezone options, and
 * simulated live ticks synchronized with the Lightweight Charts instance.
 */
export function useChartOptionsSync({
  ready,
  props,
  refs,
  viewTick,
  crosshair,
  lastPriceLine,
  sessionBreaks,
  volumeProfileMode,
  vpFromTime,
  vpToTime,
  vpAnchorTime,
  setCrosshair,
  setLastPriceLine,
  setSessionBreaks,
  setVolumeProfileMode,
  setVpFromTime,
  setVpToTime,
  setVpAnchorTime,
  setRange,
  bumpViewTick,
}: OptionsSyncParams): void {
  const activeSymbolRef = useRef<string | null>(null);

  // Restore per-symbol scale prefs when symbol changes
  useEffect(() => {
    if (!ready) {
      activeSymbolRef.current = null;
      return;
    }
    const prefs = loadScalePrefs(props.symbol);
    setCrosshair(prefs.crosshair);
    setLastPriceLine(prefs.lastPriceLine);
    setSessionBreaks(prefs.sessionBreaks);
    setVolumeProfileMode(prefs.volumeProfileMode);
    setVpFromTime(prefs.vpFromTime);
    setVpToTime(prefs.vpToTime);
    setVpAnchorTime(prefs.vpAnchorTime);
    props.onAutoScale?.(prefs.autoScale);
    props.onLogScale?.(prefs.logScale);
    props.onPctScale?.(prefs.pctScale);
    props.onInvertScale?.(prefs.invertScale);
    setRange("fit");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, props.symbol]);

  // Persist scale + display toggles per symbol (skip initial render of a symbol switch so stale state never clobbers restored prefs)
  useEffect(() => {
    if (!ready) return;
    if (activeSymbolRef.current !== props.symbol) {
      activeSymbolRef.current = props.symbol;
      return;
    }
    persistScalePrefs(props.symbol, {
      autoScale: props.autoScale,
      logScale: props.logScale,
      pctScale: props.pctScale,
      invertScale: props.invertScale,
      crosshair,
      lastPriceLine,
      sessionBreaks,
      sessionVolumeProfile: volumeProfileMode === "session",
      volumeProfileMode,
      vpFromTime,
      vpToTime,
      vpAnchorTime,
    });
  }, [
    ready,
    props.symbol,
    props.autoScale,
    props.logScale,
    props.pctScale,
    props.invertScale,
    crosshair,
    lastPriceLine,
    sessionBreaks,
    volumeProfileMode,
    vpFromTime,
    vpToTime,
    vpAnchorTime,
  ]);

  // Crosshair visibility
  useEffect(() => {
    const chart = refs.chartRef.current;
    if (!ready || !chart) return;
    chart.applyOptions({
      crosshair: {
        mode: crosshair ? CrosshairMode.Normal : CrosshairMode.Hidden,
      },
    });
    bumpViewTick();
  }, [ready, crosshair, refs, bumpViewTick]);

  // Last price line on main series
  useEffect(() => {
    const s = refs.mainRef.current;
    if (!ready || !s) return;
    s.applyOptions({
      lastValueVisible: lastPriceLine,
      priceLineVisible: lastPriceLine,
    });
  }, [ready, lastPriceLine, viewTick, refs]);

  // Scale mode
  useEffect(() => {
    const chart = refs.chartRef.current;
    if (!ready || !chart) return;
    let mode = PriceScaleMode.Normal;
    if (props.logScale) mode = PriceScaleMode.Logarithmic;
    if (props.pctScale) mode = PriceScaleMode.Percentage;
    chart.priceScale("right").applyOptions({
      mode,
      invertScale: props.invertScale,
      autoScale: props.autoScale,
    });
    const hasCompare =
      (props.compareBars?.length ?? 0) > 0 || (props.compareSymbols?.length ?? 0) > 0;
    if (hasCompare) {
      applyComparePriceScale(chart, {
        pctScale: props.pctScale,
        hasCompare: true,
        invertScale: props.invertScale,
        autoScale: props.autoScale,
        dualAxis: props.compareDualAxis,
      });
    } else {
      try {
        chart.priceScale("compare").applyOptions({ visible: false, borderVisible: false });
      } catch {
        /* compare scale unused */
      }
    }
    bumpViewTick();
  }, [
    ready,
    props.logScale,
    props.pctScale,
    props.invertScale,
    props.autoScale,
    props.compareBars,
    props.compareSymbols,
    props.compareDualAxis,
    refs,
    bumpViewTick,
  ]);

  // Timezone localization
  useEffect(() => {
    const chart = refs.chartRef.current;
    if (!ready || !chart) return;
    const tz = (props.chartTimeZone as ChartTimezone | undefined) ?? "local";
    chart.applyOptions({
      localization: localizationForTimezone(tz),
    });
  }, [ready, props.chartTimeZone, refs]);

  // Live tick
  useEffect(() => {
    if (!props.live || !ready) return;
    const id = window.setInterval(() => {
      const bars = refs.barsRef.current;
      const main = refs.mainRef.current;
      if (!bars.length || !main) return;
      const prevLast = bars[bars.length - 1];
      if (!prevLast || !Number.isFinite(prevLast.close)) return;

      const last = { ...prevLast };
      const wobble =
        last.close * (0.0002 + Math.random() * 0.0007) * (Math.random() > 0.5 ? 1 : -1);
      const nextClose = Math.max(1e-12, last.close + wobble);
      if (!Number.isFinite(nextClose)) return;
      last.close = nextClose;
      last.open = Number.isFinite(last.open) ? last.open : last.close;
      last.high = Number.isFinite(last.high)
        ? Math.max(last.high, last.open, last.close)
        : Math.max(last.open, last.close);
      last.low = Number.isFinite(last.low)
        ? Math.min(last.low, last.open, last.close)
        : Math.min(last.open, last.close);
      last.volume =
        (Number.isFinite(last.volume) && last.volume >= 0 ? last.volume : 0) +
        Math.floor(Math.random() * 50);
      bars[bars.length - 1] = last;

      const style = refs.propsRef.current.chartStyle;
      const stepSec = intervalToSeconds(refs.propsRef.current.interval);
      const mapped = mapBarsForSessionBreaks(sanitizeOhlcBars(bars), stepSec, sessionBreaks);
      refs.displayBarsRef.current = mapped;
      const display = sanitizeOhlcBars(prepareMainBars(mapped, style));
      const show = display[display.length - 1];
      if (!show) return;
      try {
        if (usesClosePointUpdate(style)) {
          (main as ISeriesApi<"Line">).update({ time: show.time, value: show.close });
        } else {
          (main as ISeriesApi<"Candlestick">).update(show);
        }
        refs.volRef.current?.update({
          time: show.time,
          value: show.volume,
          color: show.close >= show.open ? "rgba(8,153,129,0.5)" : "rgba(242,54,69,0.5)",
        });
      } catch {
        /* ignore out-of-order tick during symbol transition */
      }
      const prev = display[display.length - 2] ?? show;
      refs.propsRef.current.onOhlc?.({
        o: show.open,
        h: show.high,
        l: show.low,
        c: show.close,
        v: show.volume,
        chg: computeOhlcChangePct(show.close, prev.close),
      });
      bumpViewTick();
    }, 900);
    return () => clearInterval(id);
  }, [props.live, ready, sessionBreaks, refs, bumpViewTick]);
}
