import { useEffect, useRef } from "react";
import { CrosshairMode, PriceScaleMode } from "./canvasChart";
import { applyComparePriceScale } from "./compareSeries";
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
 * simulated live ticks synchronized with the native canvas renderer instance.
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

}
