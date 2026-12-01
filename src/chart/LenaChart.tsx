import { useEffect, useRef, useState } from "react";
import {
  PriceScaleMode,
  createChart,
  type DeepPartial,
  type ChartOptions,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { IndicatorLegend } from "../components/IndicatorLegend";
import { LENA_CHART_DEFAULTS, mergeChartOptions } from "./chartDefaults";
import { ContextMenu, type ContextMenuItem } from "./ContextMenu";
import { DrawingLayer, toolToKind } from "./DrawingLayer";
import { PriceScaleDock } from "./PriceScaleDock";
import { TimeRangeBar } from "./TimeRangeBar";
import { chartToScreen, pointFromClick } from "./coords";
import {
  rebuildSeries,
  type ExtraSeries,
  type MainSeries,
} from "./rebuildSeries";
import {
  newDrawingId,
  type ChartPoint,
  type Drawing,
  type LenaChartProps,
  type ScreenPoint,
} from "./types";

type AnySeries = MainSeries;

const PASS_TOOLS = new Set([
  "cursor",
  "cross",
  "dot",
  "tweetPin",
  "magnetWeak",
  "magnetStrong",
  "stay",
  "lock",
  "hide",
  "remove",
]);

type Pending = { a: ChartPoint; kind: Drawing["kind"] };

export function LenaChart(props: LenaChartProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainRef = useRef<AnySeries | null>(null);
  const volRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const extraRefs = useRef<ExtraSeries[]>([]);
  const barsRef = useRef(props.bars);
  const propsRef = useRef(props);
  const pendingRef = useRef<Pending | null>(null);

  const [ready, setReady] = useState(false);
  const [viewTick, setViewTick] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [draftScreen, setDraftScreen] = useState<{
    a: ScreenPoint;
    b: ScreenPoint;
    kind: Drawing["kind"];
    color: string;
  } | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const [hint, setHint] = useState("");
  const [range, setRange] = useState("fit");

  propsRef.current = props;
  pendingRef.current = pending;
  barsRef.current = props.bars;

  const drawingMode = !PASS_TOOLS.has(props.tool) && props.tool !== "zoom";
  const isZoom = props.tool === "zoom";

  // Create chart once
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const chart = createChart(
      el,
      mergeChartOptions(LENA_CHART_DEFAULTS, propsRef.current.chartOptions) as DeepPartial<ChartOptions>,
    );

    chartRef.current = chart;
    setReady(true);

    // Reproject drawings only when the visible window changes — not every mousemove
    const bump = () => setViewTick((n) => n + 1);
    chart.timeScale().subscribeVisibleLogicalRangeChange(bump);
    chart.timeScale().subscribeVisibleTimeRangeChange(bump);
    const chartEl = chart.chartElement();
    let wheelRaf = 0;
    const onWheel = () => {
      cancelAnimationFrame(wheelRaf);
      wheelRaf = requestAnimationFrame(bump);
    };
    chartEl.addEventListener("wheel", onWheel, { passive: true });

    let draftRaf = 0;
    const onMove = (param: MouseEventParams<Time>) => {
      const p = propsRef.current;
      const series = mainRef.current;
      if (!series) return;

      // draft preview while placing second point (throttled)
      const pend = pendingRef.current;
      if (pend && param.point && param.time != null) {
        const point = param.point;
        const time = param.time;
        cancelAnimationFrame(draftRaf);
        draftRaf = requestAnimationFrame(() => {
          const b = pointFromClick(series, point, time);
          const aScreen = chartToScreen(chart, series, pend.a, barsRef.current);
          const bScreen = b ? chartToScreen(chart, series, b, barsRef.current) : null;
          if (aScreen && bScreen) {
            setDraftScreen({
              a: aScreen,
              b: bScreen,
              kind: pend.kind,
              color: "#7c4dff",
            });
          }
        });
      }

      if (!param.seriesData.size || !p.onOhlc) return;
      const d = param.seriesData.get(series) as
        | { open?: number; high?: number; low?: number; close?: number; value?: number }
        | undefined;
      if (!d) return;
      const c = d.close ?? d.value ?? 0;
      const o = d.open ?? c;
      const h = d.high ?? c;
      const l = d.low ?? c;
      const bars = barsRef.current;
      const idx = bars.findIndex((b) => b.time === param.time);
      const prev = idx > 0 ? bars[idx - 1].close : bars[0]?.close ?? c;
      p.onOhlc({
        o,
        h,
        l,
        c,
        v: idx >= 0 ? bars[idx].volume : 0,
        chg: prev ? ((c - prev) / prev) * 100 : 0,
      });
    };
    chart.subscribeCrosshairMove(onMove);

    const onClick = (param: MouseEventParams<Time>) => {
      const p = propsRef.current;
      const series = mainRef.current;
      if (!series || !param.point) return;

      const tool = p.tool;
      if (tool === "zoom") {
        const ts = chart.timeScale();
        const vr = ts.getVisibleLogicalRange();
        if (vr) {
          const mid = param.logical ?? (vr.from + vr.to) / 2;
          const ev = param.sourceEvent;
          const out = Boolean(ev?.shiftKey || ev?.altKey);
          const factor = out ? 1.55 : 0.65;
          const span = Math.max(8, (vr.to - vr.from) * factor);
          ts.setVisibleLogicalRange({ from: mid - span / 2, to: mid + span / 2 });
        }
        if (!p.stayInDrawing) p.onToolChange?.("cursor");
        return;
      }

      if (PASS_TOOLS.has(tool) || p.lockDrawings) return;

      // Prefer event time; fall back to x→time so clicks near the right pad still work
      const time =
        param.time ??
        chart.timeScale().coordinateToTime(param.point.x) ??
        null;
      if (time == null) return;

      const pt = pointFromClick(series, param.point, time);
      if (!pt) return;

      const kind = toolToKind(tool);

      // one-click tools
      if (kind === "horz" || kind === "vert" || kind === "text") {
        const bars = barsRef.current;
        const last = bars[bars.length - 1];
        const first = bars[0];
        const drawing: Drawing = {
          id: newDrawingId(),
          kind,
          a: pt,
          b:
            kind === "horz"
              ? { time: (last?.time ?? pt.time) as UTCTimestamp, price: pt.price }
              : kind === "vert"
                ? {
                    time: pt.time,
                    price: first ? Math.min(first.low, pt.price) : pt.price,
                  }
                : pt,
          color: kind === "text" ? "#d1d4dc" : "#7c4dff",
          text: kind === "text" ? "Text" : undefined,
        };
        p.onAddDrawing?.(drawing);
        setPending(null);
        setDraftScreen(null);
        setHint("");
        if (!p.stayInDrawing) p.onToolChange?.("cursor");
        return;
      }

      const pend = pendingRef.current;
      if (!pend) {
        setPending({ a: pt, kind });
        setHint("Click second point");
        return;
      }

      const color =
        pend.kind === "measure"
          ? "#f0b90b"
          : pend.kind === "long"
            ? "#089981"
            : pend.kind === "short"
              ? "#f23645"
              : pend.kind === "fib"
                ? "#9e9e9e"
                : "#7c4dff";

      p.onAddDrawing?.({
        id: newDrawingId(),
        kind: pend.kind,
        a: pend.a,
        b: pt,
        color,
      });
      setPending(null);
      setDraftScreen(null);
      setHint("");
      if (!p.stayInDrawing) p.onToolChange?.("cursor");
    };
    chart.subscribeClick(onClick);

    return () => {
      cancelAnimationFrame(wheelRaf);
      cancelAnimationFrame(draftRaf);
      chartEl.removeEventListener("wheel", onWheel);
      chart.unsubscribeCrosshairMove(onMove);
      chart.unsubscribeClick(onClick);
      chart.remove();
      chartRef.current = null;
      mainRef.current = null;
      volRef.current = null;
      extraRefs.current = [];
      setReady(false);
    };
  }, []);

  // Reset pending when tool changes
  useEffect(() => {
    setPending(null);
    setDraftScreen(null);
    if (drawingMode) {
      const kind = toolToKind(props.tool);
      if (kind === "horz" || kind === "vert" || kind === "text") {
        setHint("Click chart to place");
      } else {
        setHint("Click first point");
      }
    } else if (isZoom) {
      setHint("Click zoom in · Shift+click zoom out");
    } else {
      setHint("");
    }
  }, [props.tool, drawingMode, isZoom]);

  // Rebuild series when data / style / indicators change
  useEffect(() => {
    if (!ready || !chartRef.current || !props.bars.length) return;
    const bundle = rebuildSeries(chartRef.current, props, {
      main: mainRef.current ?? undefined,
      vol: volRef.current ?? undefined,
      extras: extraRefs.current,
    });
    mainRef.current = bundle.main;
    volRef.current = bundle.vol;
    extraRefs.current = bundle.extras;
    applyDefaultViewport(props.bars.length);
    setViewTick((n) => n + 1);

    const last = props.bars[props.bars.length - 1];
    const prev = props.bars[props.bars.length - 2] ?? last;
    if (last) {
      props.onOhlc?.({
        o: last.open,
        h: last.high,
        l: last.low,
        c: last.close,
        v: last.volume,
        chg: prev ? ((last.close - prev.close) / prev.close) * 100 : 0,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, props.bars, props.chartStyle, props.indicators, props.compareBars]);

  // Scale mode
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    let mode = PriceScaleMode.Normal;
    if (props.logScale) mode = PriceScaleMode.Logarithmic;
    if (props.pctScale) mode = PriceScaleMode.Percentage;
    chart.priceScale("right").applyOptions({
      mode,
      invertScale: props.invertScale,
      autoScale: props.autoScale,
    });
  }, [ready, props.logScale, props.pctScale, props.invertScale, props.autoScale]);

  // Live tick
  useEffect(() => {
    if (!props.live || !ready) return;
    const id = window.setInterval(() => {
      const bars = barsRef.current;
      if (!bars.length || !mainRef.current) return;
      const last = { ...bars[bars.length - 1] };
      const wobble =
        last.close * (0.0002 + Math.random() * 0.0007) * (Math.random() > 0.5 ? 1 : -1);
      last.close = Math.max(1e-12, last.close + wobble);
      last.high = Math.max(last.high, last.close);
      last.low = Math.min(last.low, last.close);
      last.volume += Math.floor(Math.random() * 50);
      bars[bars.length - 1] = last;
      try {
        const style = propsRef.current.chartStyle;
        if (
          style === "line" ||
          style === "lineMarkers" ||
          style === "step" ||
          style === "area" ||
          style === "baseline" ||
          style === "columns" ||
          style === "highLow"
        ) {
          (mainRef.current as ISeriesApi<"Line">).update({
            time: last.time,
            value: last.close,
          });
        } else {
          (mainRef.current as ISeriesApi<"Candlestick">).update(last);
        }
        volRef.current?.update({
          time: last.time,
          value: last.volume,
          color:
            last.close >= last.open ? "rgba(8,153,129,0.45)" : "rgba(242,54,69,0.45)",
        });
      } catch {
        /* */
      }
      const prev = bars[bars.length - 2] ?? last;
      propsRef.current.onOhlc?.({
        o: last.open,
        h: last.high,
        l: last.low,
        c: last.close,
        v: last.volume,
        chg: ((last.close - prev.close) / prev.close) * 100,
      });
      setViewTick((n) => n + 1);
    }, 900);
    return () => clearInterval(id);
  }, [props.live, ready]);

  function applyDefaultViewport(barCount: number) {
    const chart = chartRef.current;
    if (!chart || barCount < 2) return;
    const visible = Math.min(barCount - 1, Math.max(40, Math.floor(barCount * 0.18)));
    chart.timeScale().setVisibleLogicalRange({
      from: barCount - visible,
      to: barCount + 2,
    });
  }

  const applyRange = (key: string) => {
    setRange(key);
    const chart = chartRef.current;
    const bars = barsRef.current;
    if (!chart || !bars.length) return;
    const ts = chart.timeScale();
    if (key === "All" || key === "fit") {
      ts.fitContent();
      return;
    }
    const map: Record<string, number> = {
      "1D": 24,
      "5D": 120,
      "1M": 180,
      "3M": 360,
      "6M": 420,
      YTD: 200,
      "1Y": 280,
      "5Y": 500,
    };
    const n = Math.min(bars.length - 1, map[key] ?? 100);
    ts.setVisibleLogicalRange({
      from: bars.length - n,
      to: bars.length + 2,
    });
  };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setCtx({ x: e.clientX, y: e.clientY });
  };

  const ctxItems = (): ContextMenuItem[] => [
    {
      type: "item",
      label: props.logScale ? "Linear scale" : "Logarithmic scale",
      shortcut: "L",
      action: () => {
        props.onLogScale?.(!props.logScale);
        if (!props.logScale) props.onPctScale?.(false);
      },
    },
    {
      type: "item",
      label: props.autoScale ? "Lock scale" : "Auto scale",
      action: () => props.onAutoScale?.(!props.autoScale),
    },
    {
      type: "item",
      label: "Percent scale",
      action: () => {
        props.onPctScale?.(!props.pctScale);
        if (!props.pctScale) props.onLogScale?.(false);
      },
    },
    { type: "sep" },
    {
      type: "item",
      label: "Trend line",
      shortcut: "T",
      action: () => props.onToolChange?.("trend"),
    },
    {
      type: "item",
      label: "Horizontal line",
      shortcut: "H",
      action: () => props.onToolChange?.("horz"),
    },
    {
      type: "item",
      label: "Fib retracement",
      shortcut: "F",
      action: () => props.onToolChange?.("fibRetrace"),
    },
    { type: "sep" },
    {
      type: "item",
      label: "Reset view",
      action: () => applyDefaultViewport(barsRef.current.length),
    },
    {
      type: "item",
      label: "Remove selected",
      danger: true,
      action: () => {
        if (props.selectedDrawingId) props.onRemoveDrawing?.(props.selectedDrawingId);
      },
    },
    {
      type: "item",
      label: "Clear all drawings",
      danger: true,
      action: () => props.onClearDrawings?.(),
    },
  ];

  const visible = props.hideDrawings ? [] : props.drawings;
  const chart = ready ? chartRef.current : null;
  const series = ready ? mainRef.current : null;

  return (
    <div
      className={`chart-wrap lena-chart${drawingMode || isZoom ? " is-drawing" : ""}`}
      onContextMenu={onContextMenu}
    >
      <div ref={hostRef} className="chart-host" />

      <IndicatorLegend
        symbol={props.symbol}
        interval={props.interval}
        live={props.live}
        ohlc={props.ohlc}
        indicators={props.indicators}
        onRemove={(id) => props.onRemoveIndicator?.(id)}
        onToggleVisible={(id) => props.onToggleIndicatorVisible?.(id)}
        onUpdate={(id, patch) => props.onUpdateIndicator?.(id, patch)}
      />

      {hint && <div className="draw-hint">{hint}</div>}

      <TimeRangeBar active={range} onPick={applyRange} />

      <PriceScaleDock
        logScale={props.logScale}
        pctScale={props.pctScale}
        invertScale={props.invertScale}
        autoScale={props.autoScale}
        onLogScale={(v) => props.onLogScale?.(v)}
        onPctScale={(v) => props.onPctScale?.(v)}
        onInvertScale={(v) => props.onInvertScale?.(v)}
        onAutoScale={(v) => props.onAutoScale?.(v)}
        onReset={() => {
          props.onAutoScale?.(true);
          props.onLogScale?.(false);
          props.onPctScale?.(false);
          props.onInvertScale?.(false);
        }}
      />

      <DrawingLayer
        chart={chart}
        series={series}
        bars={props.bars}
        drawings={visible}
        draft={draftScreen}
        selectedId={props.selectedDrawingId ?? null}
        placing={drawingMode || isZoom || !!pending}
        version={viewTick + visible.length}
        onSelect={(id) => props.onSelectDrawing?.(id)}
        onContextMenu={onContextMenu}
      />

      {ctx && (
        <ContextMenu x={ctx.x} y={ctx.y} items={ctxItems()} onClose={() => setCtx(null)} />
      )}
    </div>
  );
}
