import { useMemo } from "react";
import {
  barsForInterval,
  generateBars,
  seriesSeed,
  toHeikinAshi,
} from "../data/ohlc";
import type { DeskState } from "./useDeskState";

/** Shared series for chart + tweet pin snap. */
export function useSeriesBars(desk: DeskState) {
  return useMemo(() => {
    const { count, stepSec } = barsForInterval(desk.interval);
    const salt = seriesSeed(desk.symbol.symbol, desk.interval, desk.symbol.last);
    const raw = generateBars(desk.symbol.last, count, stepSec, salt);
    return desk.chartStyle === "heikin" ? toHeikinAshi(raw) : raw;
  }, [desk.symbol.symbol, desk.symbol.last, desk.interval, desk.chartStyle]);
}
