import { useEffect, useRef } from "react";
import { readDeskStorage, writeDeskStorage } from "../hooks/usePersistentState";
import { timeSeconds, type IChartApi } from "./canvasChart";
import type { LenaChartRefs } from "./lenaChartTypes";

type SavedViewport = {
  from: number;
  to: number;
  anchorTime: number;
  anchorIndex: number;
};

function readAll(): Record<string, SavedViewport> {
  const value = readDeskStorage("viewports");
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, SavedViewport>
    : {};
}

export function useViewportPersistence(ready: boolean, refs: LenaChartRefs) {
  const active = useRef<{ key: string; chart: IChartApi } | null>(null);
  const suspended = useRef(false);

  const save = () => {
    const current = active.current;
    if (!current || suspended.current || refs.chartRef.current !== current.chart) return;
    const view = current.chart.timeScale().getVisibleLogicalRange();
    const data = refs.mainRef.current?.data();
    if (!view || !data?.length) return;
    const center = (view.from + view.to) / 2;
    const anchorIndex = Math.max(0, Math.min(data.length - 1, Math.round(center)));
    const saved: SavedViewport = {
      from: view.from,
      to: view.to,
      anchorTime: timeSeconds(data[anchorIndex]!.time),
      anchorIndex,
    };
    const all = readAll();
    delete all[current.key];
    all[current.key] = saved;
    const keys = Object.keys(all);
    for (const key of keys.slice(0, Math.max(0, keys.length - 40))) delete all[key];
    writeDeskStorage("viewports", all);
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    const chart = refs.chartRef.current;
    if (!ready || !chart) return;
    const listener = () => saveRef.current();
    chart.timeScale().subscribeVisibleLogicalRangeChange(listener);
    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(listener);
    };
  }, [ready, refs]);

  const restore = (chart: IChartApi, fallback: () => void): void => {
    const p = refs.propsRef.current;
    active.current = null;
    if (!p.persistViewport) {
      fallback();
      return;
    }
    const key = JSON.stringify([p.persistViewport, p.symbol, p.interval]);
    const saved = readAll()[key];
    const data = refs.mainRef.current?.data();
    if (
      saved && data?.length &&
      [saved.from, saved.to, saved.anchorTime, saved.anchorIndex].every(Number.isFinite) &&
      saved.to > saved.from
    ) {
      let index = data.findIndex((d) => timeSeconds(d.time) >= saved.anchorTime);
      if (index < 0) index = data.length - 1;
      const shift = index - saved.anchorIndex;
      chart.timeScale().setVisibleLogicalRange({ from: saved.from + shift, to: saved.to + shift });
    } else {
      fallback();
    }
    active.current = { key, chart };
  };

  return { suspended, restore, active };
}
