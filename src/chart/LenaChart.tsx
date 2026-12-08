import { useEffect, useRef, useState } from "react";
import "./chartChrome.css";
import {
  CrosshairMode,
  PriceScaleMode,
  createChart,
  type DeepPartial,
  type ChartOptions,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
} from "lightweight-charts";
import { IndicatorLegend } from "../components/IndicatorLegend";
import { LENA_CHART_DEFAULTS, mergeChartOptions } from "./chartDefaults";
import { ContextMenu, type ContextMenuItem } from "./ContextMenu";
import { DrawingLayer, toolToKind } from "./DrawingLayer";
import { PriceScaleDock } from "./PriceScaleDock";
import { VolumeProfileBucketPane } from "./VolumeProfileBucketPane";
import { VolumeProfileHistogramOverlay } from "./VolumeProfileHistogramOverlay";
import {
  profileBinsForDrawing,
  VolumeProfileDrawingOverlays,
} from "./volumeProfileDrawings";
import { ReplayScrubber } from "./ReplayScrubber";
import { SessionGapBands } from "./SessionGapBands";
import { TimeRangeBar } from "./TimeRangeBar";
import { patchMainSeriesStyle } from "./patchMainSeriesStyle";
import { chartPointForPlacement, chartToScreen, pointFromClick, screenToChart } from "./coords";
import { DEFAULT_SCALE_PREFS, loadScalePrefs, persistScalePrefs } from "./scalePrefs";
import { readVolHeightRatio, saveVolPaneHeightRatio } from "./volumePane";
import type { Bar } from "../data/ohlc";
import { intervalToSeconds } from "../data/ohlc";
import { prepareMainBars, usesClosePointUpdate } from "./chartStyleSeries";
import { mapBarsForSessionBreaks } from "./sessionBreaks";
import { applyComparePriceScale } from "./compareSeries";
import {
  disposeSeriesBundle,
  rebuildSeries,
  restyleMainSeries,
  type ExtraSeries,
  type MainSeries,
} from "./rebuildSeries";
import { decimateDrawingsForViewport } from "./overlayDecimate";
import { forecastToolMeta } from "../lib/forecastTools";
import { encodePositionMeta, DEFAULT_POSITION_R } from "../lib/positionTools";
import {
  defaultFreehandStrokeForTool,
  encodeFreehandStroke,
} from "../lib/freehandStroke";
import { closePriceAtTime } from "../lib/deskCrosshairLink";
import { precomputeWorkerIndicators } from "../lib/indicatorPrecompute";
import {
  arrowMarkerVariant,
  clickWasDrag,
  cloneDrawing,
  defaultAnnotationText,
  drawingVertices,
  horzSecondAnchor,
  isArrowOneClickTool,
  isCalloutTool,
  isFreehandDrawTool,
  isOneClickDrawKind,
  isPickDrawTool,
  isPolylineDrawKind,
  isTextAnnotationTool,
  isThreeClickDrawKind,
  offsetDrawing,
  pickDrawingAt,
  vertSecondAnchor,
  FREEHAND_SAMPLE_PX,
} from "../lib/drawings";
import {
  encodePatternDrawingText,
  isPatternDrawTool,
  patternSpecForTool,
} from "../lib/patternTools";
import { encodeAnnotationText } from "../lib/annotationTools";
import {
  encodeChannelVariant,
  encodeFibTimeVariant,
  encodePitchforkVariant,
  regressionLineChartPoints,
} from "../lib/channelTools";
import { fmtPrice } from "../lib/format";
import { localizationForTimezone } from "../lib/chartLocalization";
import type { ChartTimezone } from "../lib/deskPrefs";
import {
  downloadProfileBinsJson,
  menuVolumeProfileBins,
  utcDayKey,
  type VolumeProfileMode,
} from "../lib/volumeProfile";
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

type Pending = { kind: Drawing["kind"]; points: ChartPoint[] };

export function LenaChart(props: LenaChartProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainRef = useRef<AnySeries | null>(null);
  const volRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const extraRefs = useRef<ExtraSeries[]>([]);
  const barsRef = useRef(props.bars);
  const displayBarsRef = useRef<Bar[]>(props.bars);
  const propsRef = useRef(props);
  const pendingRef = useRef<Pending | null>(null);
  const dragRef = useRef<{
    id: string;
    origin: Drawing;
    anchorChart: ChartPoint;
    undoBase: Drawing[];
  } | null>(null);
  const freehandRef = useRef<{ points: ChartPoint[]; pointerId: number } | null>(null);

  const [ready, setReady] = useState(false);
  const [viewTick, setViewTick] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [draftScreen, setDraftScreen] = useState<{
    a: ScreenPoint;
    b: ScreenPoint;
    kind: Drawing["kind"];
    color: string;
    text?: string;
    chartA?: ChartPoint;
    chartB?: ChartPoint;
    vertices?: ScreenPoint[];
  } | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const [hint, setHint] = useState("");
  const [range, setRange] = useState("fit");
  const [crosshair, setCrosshair] = useState(DEFAULT_SCALE_PREFS.crosshair);
  const [lastPriceLine, setLastPriceLine] = useState(DEFAULT_SCALE_PREFS.lastPriceLine);
  const [sessionBreaks, setSessionBreaks] = useState(DEFAULT_SCALE_PREFS.sessionBreaks);
  const [volumeProfileMode, setVolumeProfileMode] = useState<VolumeProfileMode>(
    DEFAULT_SCALE_PREFS.volumeProfileMode,
  );
  const [vpFromTime, setVpFromTime] = useState<number | undefined>();
  const [vpToTime, setVpToTime] = useState<number | undefined>();
  const [vpAnchorTime, setVpAnchorTime] = useState<number | undefined>();
  const viewportKeyRef = useRef("");
  const indicatorRebuildSeqRef = useRef(0);
  const prevStyleRef = useRef(props.chartStyle);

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

    // Reproject drawings when time/price mapping changes (pan, zoom, autoscale).
    const bump = () => setViewTick((n) => n + 1);
    const bumpAfterPaint = () => {
      requestAnimationFrame(() => requestAnimationFrame(bump));
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(bumpAfterPaint);
    chart.timeScale().subscribeVisibleTimeRangeChange(bumpAfterPaint);
    chart.timeScale().subscribeSizeChange(bump);
    const chartEl = chart.chartElement();
    let wheelRaf = 0;
    const onWheel = () => {
      cancelAnimationFrame(wheelRaf);
      wheelRaf = requestAnimationFrame(bumpAfterPaint);
    };
    chartEl.addEventListener("wheel", onWheel, { passive: true });
    const projectDrawing = (d: Drawing) => {
      const series = mainRef.current;
      if (!series) return null;
      const verts = drawingVertices(d)
        .map((cp) => chartToScreen(chart, series, cp, displayBarsRef.current))
        .filter((p): p is ScreenPoint => p != null);
      const a = verts[0] ?? chartToScreen(chart, series, d.a, displayBarsRef.current);
      const b = verts[verts.length - 1] ?? chartToScreen(chart, series, d.b, displayBarsRef.current);
      if (!a || !b) return null;
      return { a, b, verts: verts.length >= 2 ? verts : undefined };
    };

    const chartPtFromPointer = (e: PointerEvent): ChartPoint | null => {
      const series = mainRef.current;
      const c = chartRef.current;
      if (!series || !c) return null;
      const rect = c.chartElement().getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const time = c.timeScale().coordinateToTime(x);
      if (time == null) return null;
      const replay = propsRef.current.replay;
      return chartPointForPlacement(
        c,
        series,
        { x, y },
        time,
        propsRef.current.magnet,
        displayBarsRef.current,
        { clampToBars: Boolean(replay?.enabled && replay.hideFuture) },
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      const fh = freehandRef.current;
      if (fh && e.pointerId === fh.pointerId) {
        freehandRef.current = null;
        try {
          chartEl.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        const p = propsRef.current;
        lastFreehandScreen = null;
        if (fh.points.length >= 2 && p.onAddDrawing) {
          const pts = fh.points;
          const stroke = defaultFreehandStrokeForTool(p.tool);
          const drawing: Drawing = {
            id: newDrawingId(),
            kind: "highlight",
            a: pts[0],
            b: pts[pts.length - 1],
            color: stroke.kind === "brush" ? "#7c4dff" : "#f0b90b",
            points: pts,
            text: encodeFreehandStroke(stroke),
          };
          p.onAddDrawing(drawing);
          if (!p.stayInDrawing) p.onToolChange?.("cursor");
        }
        setDraftScreen(null);
        pressAt = null;
      }
      const drag = dragRef.current;
      if (drag) {
        dragRef.current = null;
        const p = propsRef.current;
        const cur = p.drawings;
        if (p.onReplaceDrawings && JSON.stringify(drag.undoBase) !== JSON.stringify(cur)) {
          p.onReplaceDrawings(cur, { undoBase: drag.undoBase });
        }
      }
      bumpAfterPaint();
      const c = chartRef.current;
      if (c && volRef.current) {
        const ratio = readVolHeightRatio(c);
        if (ratio != null) saveVolPaneHeightRatio(propsRef.current.symbol, ratio);
      }
    };
    chartEl.addEventListener("pointerup", onPointerUp);

    let pressAt: { x: number; y: number } | null = null;
    let lastFreehandScreen: ScreenPoint | null = null;
    const onPointerDown = (e: PointerEvent) => {
      pressAt = { x: e.clientX, y: e.clientY };
      const p = propsRef.current;
      if (isFreehandDrawTool(p.tool) && !p.lockDrawings) {
        const pt = chartPtFromPointer(e);
        if (pt) {
          freehandRef.current = { points: [pt], pointerId: e.pointerId };
          lastFreehandScreen = { x: e.clientX, y: e.clientY };
          try {
            chartEl.setPointerCapture(e.pointerId);
          } catch {
            /* ignore */
          }
        }
      }
    };
    const onPointerMoveStroke = (e: PointerEvent) => {
      const fh = freehandRef.current;
      if (!fh || e.pointerId !== fh.pointerId) return;
      const series = mainRef.current;
      const c = chartRef.current;
      if (!series || !c) return;
      if (lastFreehandScreen) {
        const dist = Math.hypot(e.clientX - lastFreehandScreen.x, e.clientY - lastFreehandScreen.y);
        if (dist < FREEHAND_SAMPLE_PX) return;
      }
      const pt = chartPtFromPointer(e);
      if (!pt) return;
      fh.points.push(pt);
      lastFreehandScreen = { x: e.clientX, y: e.clientY };
      const screens = fh.points
        .map((cp) => chartToScreen(c, series, cp, displayBarsRef.current))
        .filter((s): s is ScreenPoint => s != null);
      if (screens.length >= 2) {
        const stroke = defaultFreehandStrokeForTool(propsRef.current.tool);
        setDraftScreen({
          a: screens[0],
          b: screens[screens.length - 1],
          kind: "highlight",
          color: stroke.kind === "brush" ? "#7c4dff" : "#f0b90b",
          text: encodeFreehandStroke(stroke),
          vertices: screens,
          chartA: fh.points[0],
          chartB: fh.points[fh.points.length - 1],
        });
      }
    };
    chartEl.addEventListener("pointerdown", onPointerDown);
    chartEl.addEventListener("pointermove", onPointerMoveStroke);

    const colorForKind = (kind: Drawing["kind"]) => {
      const override = propsRef.current.placementColor;
      if (override) return override;
      return kind === "measure"
        ? "#f0b90b"
        : kind === "long"
          ? "#089981"
          : kind === "short"
            ? "#f23645"
            : kind === "fib" ||
                kind === "fibExt" ||
                kind === "fibChannel" ||
                kind === "fibCircles" ||
                kind === "fibSpeedArcs"
              ? "#9e9e9e"
              : kind === "fibSpiral" || kind === "fibWedge"
                ? "#9e9e9e"
                : kind === "highlight"
                  ? "#f0b90b"
                  : kind === "pitchfan"
                    ? "#f0b90b"
                    : "#7c4dff";
    };

    const variantTextForTool = (toolId: string) =>
      encodeChannelVariant(toolId) ?? encodePitchforkVariant(toolId) ?? encodeFibTimeVariant(toolId);

    const commitVertexDrawing = (
      kind: Drawing["kind"],
      points: ChartPoint[],
      extra?: { text?: string },
    ) => {
      const p = propsRef.current;
      const patternNeed = isPatternDrawTool(p.tool)
        ? patternSpecForTool(p.tool)?.count
        : undefined;
      const need =
        p.tool === "disjoint" ? 4 : patternNeed ?? (isThreeClickDrawKind(kind) ? 3 : 2);
      if (points.length < need) return;
      const ft = forecastToolMeta(p.tool);
      const drawKind = ft?.kind ?? kind;
      const storeVerts =
        isPolylineDrawKind(drawKind) || isThreeClickDrawKind(drawKind) || p.tool === "disjoint";
      const positionText =
        drawKind === "long" || drawKind === "short"
          ? encodePositionMeta({
              r: DEFAULT_POSITION_R,
              tag: ft?.tag === "Forecast" ? "Forecast" : undefined,
            })
          : undefined;
      const drawing: Drawing = {
        id: newDrawingId(),
        kind: drawKind,
        a: points[0],
        b: drawKind === "fibExt" ? points[2] : points[points.length - 1],
        color: ft?.color ?? colorForKind(drawKind),
        text:
          extra?.text ??
          positionText ??
          ft?.tag ??
          variantTextForTool(p.tool) ??
          (drawKind === "callout" ? defaultAnnotationText("callout") : undefined),
        points: storeVerts ? points : undefined,
      };
      p.onAddDrawing?.(drawing);
      setPending(null);
      setDraftScreen(null);
      setHint("");
      if (!p.stayInDrawing) p.onToolChange?.("cursor");
    };

  const tryFinishOpenPolyline = () => {
      if (isPatternDrawTool(propsRef.current.tool)) return;
      const pend = pendingRef.current;
      if (!pend || pend.kind !== "polyline" || pend.points.length < 2) return;
      commitVertexDrawing(pend.kind, pend.points);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") tryFinishOpenPolyline();
    };
    const onDblClick = (e: MouseEvent) => {
      if (isPatternDrawTool(propsRef.current.tool)) return;
      if (pendingRef.current?.kind === "polyline") {
        e.preventDefault();
        tryFinishOpenPolyline();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    chartEl.addEventListener("dblclick", onDblClick);

    let draftRaf = 0;
    const onMove = (param: MouseEventParams<Time>) => {
      const p = propsRef.current;
      const series = mainRef.current;
      if (!series) return;

      const drag = dragRef.current;
      if (drag && param.point && param.time != null && !p.lockDrawings) {
        if (p.drawings.find((x) => x.id === drag.id)?.locked) return;
        const curPt = pointFromClick(series, param.point, param.time);
        if (curPt && p.onReplaceDrawings) {
          const dTime = (curPt.time as number) - (drag.anchorChart.time as number);
          const dPrice = curPt.price - drag.anchorChart.price;
          const moved = offsetDrawing(drag.origin, dTime, dPrice);
          const next = p.drawings.map((d) => (d.id === drag.id ? moved : d));
          p.onReplaceDrawings(next);
        }
      }

      // draft preview while placing second point (throttled)
      const pend = pendingRef.current;
      if (
        pend &&
        !isOneClickDrawKind(pend.kind) &&
        !isTextAnnotationTool(p.tool) &&
        param.point &&
        param.time != null
      ) {
        const point = param.point;
        const time = param.time;
        cancelAnimationFrame(draftRaf);
        draftRaf = requestAnimationFrame(() => {
          const replayClamp = Boolean(p.replay?.enabled && p.replay.hideFuture);
          const b = chartPointForPlacement(
            chart,
            series,
            point,
            time,
            p.magnet,
            displayBarsRef.current,
            { clampToBars: replayClamp },
          );
          const anchors = pend.points;
          const screens = anchors
            .map((cp) => chartToScreen(chart, series, cp, displayBarsRef.current))
            .filter((s): s is ScreenPoint => s != null);
          const bScreen = b ? chartToScreen(chart, series, b, displayBarsRef.current) : null;
          if (!screens.length || !bScreen) return;
          const triPreview =
            isThreeClickDrawKind(pend.kind) && anchors.length >= 2
              ? [...screens, bScreen]
              : undefined;
          setDraftScreen({
            a: screens[0],
            b: bScreen,
            kind: pend.kind,
            color: colorForKind(pend.kind),
            text: isPatternDrawTool(p.tool)
              ? encodePatternDrawingText(p.tool)
              : pend.kind === "callout"
                ? defaultAnnotationText("callout")
                : undefined,
            chartA: anchors[0],
            chartB: b ?? undefined,
            vertices: isPolylineDrawKind(pend.kind)
              ? [...screens, bScreen]
              : triPreview,
          });
        });
      }

      if (p.onPublishLinkedCrosshair && p.paneId) {
        if (param.time == null) p.onPublishLinkedCrosshair(p.paneId, null);
        else p.onPublishLinkedCrosshair(p.paneId, Number(param.time), param.logical ?? undefined);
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
      const idx =
        param.logical != null
          ? Math.min(bars.length - 1, Math.max(0, Math.round(param.logical)))
          : displayBarsRef.current.findIndex((b) => b.time === param.time);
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

      const ev = param.sourceEvent as MouseEvent | undefined;

      if (tool === "remove" && !p.lockDrawings && param.point) {
        if (!clickWasDrag(pressAt, ev)) {
          const hit = pickDrawingAt(
            p.hideDrawings ? [] : p.drawings.filter((d) => !d.hidden),
            param.point.x,
            param.point.y,
            projectDrawing,
          );
          if (hit) p.onRemoveDrawing?.(hit);
        }
        pressAt = null;
        return;
      }

      if (isPickDrawTool(tool) && !p.lockDrawings && param.point) {
        if (!clickWasDrag(pressAt, ev)) {
          const hit = pickDrawingAt(
            p.hideDrawings ? [] : p.drawings.filter((d) => !d.hidden),
            param.point.x,
            param.point.y,
            projectDrawing,
          );
          p.onSelectDrawing?.(hit);
        }
        pressAt = null;
        return;
      }

      if (PASS_TOOLS.has(tool) || p.lockDrawings) return;
      if (isFreehandDrawTool(tool)) return;
      if (clickWasDrag(pressAt, ev)) {
        pressAt = null;
        setPending(null);
        setDraftScreen(null);
        return;
      }
      pressAt = null;

      // Prefer event time; fall back to x→time so clicks near the right pad still work
      const time =
        param.time ??
        chart.timeScale().coordinateToTime(param.point.x) ??
        null;
      if (time == null) return;

      const pt = chartPointForPlacement(
        chart,
        series,
        param.point,
        time,
        p.magnet,
        displayBarsRef.current,
        { clampToBars: Boolean(p.replay?.enabled && p.replay.hideFuture) },
      );
      if (!pt) return;

      const kind = toolToKind(tool);
      const placeKind = isTextAnnotationTool(tool) ? ("text" as const) : kind;

      if (tool === "anchoredVp") {
        const drawing: Drawing = {
          id: newDrawingId(),
          kind: "vpAnchored",
          a: pt,
          b: pt,
          color: "#7c4dff",
        };
        p.onAddDrawing?.(drawing);
        setPending(null);
        setDraftScreen(null);
        setHint("");
        if (!p.stayInDrawing) p.onToolChange?.("cursor");
        return;
      }

      // one-click tools (text/note must not enter two-click trend flow)
      if (isOneClickDrawKind(placeKind) || isTextAnnotationTool(tool) || isArrowOneClickTool(tool)) {
        const disp = displayBarsRef.current;
        const arrowOne = isArrowOneClickTool(tool);
        const drawing: Drawing = {
          id: newDrawingId(),
          kind: arrowOne ? "arrow" : placeKind,
          a: pt,
          b:
            placeKind === "horz" || placeKind === "horzRay"
              ? horzSecondAnchor(pt, disp)
              : placeKind === "vert"
                ? vertSecondAnchor(pt, disp)
                : pt,
          color:
            placeKind === "text"
              ? tool === "note"
                ? "#f0b90b"
                : "#d1d4dc"
              : "#7c4dff",
          text: arrowOne
            ? arrowMarkerVariant(tool)
            : placeKind === "text"
              ? encodeAnnotationText(
                  tool,
                  tool === "priceNote"
                    ? fmtPrice(pt.price)
                    : defaultAnnotationText(tool),
                )
              : undefined,
        };
        p.onAddDrawing?.(drawing);
        setPending(null);
        setDraftScreen(null);
        setHint("");
        if (!p.stayInDrawing) p.onToolChange?.("cursor");
        return;
      }

      const patternSpec = patternSpecForTool(tool);
      if (patternSpec) {
        const pend = pendingRef.current;
        if (!pend || pend.kind !== "polyline") {
          setPending({ kind: "polyline", points: [pt] });
          setHint(`${patternSpec.name}: click point ${patternSpec.labels[0]} (1/${patternSpec.count})`);
          return;
        }
        const nextPts = [...pend.points, pt];
        if (nextPts.length >= patternSpec.count) {
          commitVertexDrawing("polyline", nextPts.slice(0, patternSpec.count), {
            text: isPatternDrawTool(tool) ? encodePatternDrawingText(tool) : undefined,
          });
          return;
        }
        setPending({ kind: "polyline", points: nextPts });
        const nextLab = patternSpec.labels[nextPts.length] ?? `${nextPts.length + 1}`;
        setHint(`${patternSpec.name}: click point ${nextLab} (${nextPts.length + 1}/${patternSpec.count})`);
        return;
      }

      if (tool === "disjoint") {
        const chKind = "parallel" as const;
        const pend = pendingRef.current;
        if (!pend || pend.kind !== chKind) {
          setPending({ kind: chKind, points: [pt] });
          setHint("Disjoint channel: rail 1 end (2/4)");
          return;
        }
        const nextPts = [...pend.points, pt];
        if (nextPts.length < 4) {
          setPending({ kind: chKind, points: nextPts });
          const hint =
            nextPts.length === 1
              ? "Disjoint: rail 2 start (3/4)"
              : "Disjoint: rail 2 end (4/4)";
          setHint(hint);
          return;
        }
        commitVertexDrawing(chKind, nextPts.slice(0, 4));
        return;
      }

      if (tool === "regres") {
        const regKind = "parallel" as const;
        const pend = pendingRef.current;
        if (!pend || pend.kind !== regKind) {
          setPending({ kind: regKind, points: [pt] });
          setHint("Regression: click range end (2nd point)");
          return;
        }
        const bars = displayBarsRef.current;
        const fitted = regressionLineChartPoints(
          bars as { time: ChartPoint["time"]; close: number }[],
          pend.points[0].time,
          pt.time,
        );
        const endpoints: ChartPoint[] = fitted
          ? [fitted.a, fitted.b]
          : [pend.points[0]!, { time: pt.time, price: pt.price }];
        commitVertexDrawing(regKind, endpoints, {
          text: encodeChannelVariant("regres"),
        });
        return;
      }

      if (isPolylineDrawKind(kind)) {
        const pend = pendingRef.current;
        if (!pend || pend.kind !== kind) {
          setPending({ kind, points: [pt] });
          setHint(
            kind === "path"
              ? "Click second point"
              : "Click next point · Enter or double-click to finish",
          );
          return;
        }
        const nextPts = [...pend.points, pt];
        if (kind === "path" && pend.points.length === 1) {
          commitVertexDrawing(kind, nextPts);
          return;
        }
        setPending({ kind, points: nextPts });
        setHint(`${nextPts.length} points · Enter or double-click to finish`);
        return;
      }

      if (isThreeClickDrawKind(kind)) {
        const pend = pendingRef.current;
        if (!pend || pend.kind !== kind) {
          setPending({ kind, points: [pt] });
          const secondHint =
            kind === "parallel" || kind === "fibChannel"
              ? "Click channel end (2nd point)"
              : kind === "pitchfork" || kind === "pitchfan"
                ? "Click baseline end (2nd point)"
                : "Click trend end (2nd point)";
          setHint(secondHint);
          return;
        }
        if (pend.points.length === 1) {
          setPending({ kind, points: [pend.points[0], pt] });
          const thirdHint =
            kind === "parallel" || kind === "fibChannel"
              ? "Click channel width (3rd point)"
              : kind === "pitchfork"
                ? "Click median anchor (3rd point)"
                : kind === "pitchfan"
                  ? "Click fan apex (3rd point)"
                  : "Click retracement end (3rd point)";
          setHint(thirdHint);
          return;
        }
        if (pend.points.length === 2) {
          commitVertexDrawing(kind, [pend.points[0], pend.points[1], pt]);
          return;
        }
        return;
      }

      const pend = pendingRef.current;
      if (!pend || pend.kind !== kind) {
        setPending({ kind, points: [pt] });
        setHint(
          kind === "callout"
            ? "Click callout label position (2nd point)"
            : kind === "arrow"
              ? "Click arrow head (2nd point)"
              : kind === "fibCircles"
                ? "Click on circumference (2nd point)"
                : kind === "fibSpeedArcs"
                  ? "Click arc radius end (2nd point)"
                  : "Click second point",
        );
        return;
      }

      commitVertexDrawing(pend.kind, [pend.points[0], pt]);
    };
    chart.subscribeClick(onClick);

    return () => {
      cancelAnimationFrame(wheelRaf);
      cancelAnimationFrame(draftRaf);
      chartEl.removeEventListener("wheel", onWheel);
      chartEl.removeEventListener("pointerup", onPointerUp);
      chartEl.removeEventListener("pointerdown", onPointerDown);
      chartEl.removeEventListener("pointermove", onPointerMoveStroke);
      window.removeEventListener("keydown", onKeyDown);
      chartEl.removeEventListener("dblclick", onDblClick);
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

  useEffect(() => {
    if (!ready || !chartRef.current || !mainRef.current) return;
    const pulse = props.linkedCrosshair;
    const paneId = props.paneId;
    if (!pulse || !paneId || pulse.source === paneId) return;
    const price = closePriceAtTime(displayBarsRef.current, Number(pulse.time));
    if (price == null) return;
    try {
      chartRef.current.setCrosshairPosition(price, pulse.time, mainRef.current);
    } catch {
      /* chart not ready */
    }
  }, [ready, props.linkedCrosshair, props.paneId]);

  // Restore per-symbol scale prefs when symbol changes
  useEffect(() => {
    if (!ready) return;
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

  // Persist scale + display toggles per symbol
  useEffect(() => {
    if (!ready) return;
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

  // Reset pending when tool changes
  useEffect(() => {
    setPending(null);
    setDraftScreen(null);
    if (drawingMode) {
      const kind = toolToKind(props.tool);
      if (isOneClickDrawKind(kind) || isTextAnnotationTool(props.tool) || isArrowOneClickTool(props.tool)) {
        setHint(
          isTextAnnotationTool(props.tool)
            ? "Click to place note · drag pans"
            : isArrowOneClickTool(props.tool)
              ? "Click chart to place arrow marker"
              : "Click chart to place",
        );
      } else if (isCalloutTool(props.tool)) {
        setHint("Click arrow tip (1st point)");
      } else if (kind === "fibExt") {
        setHint("Click trend start (1st point)");
      } else if (kind === "parallel" || kind === "fibChannel") {
        setHint("Click channel start (1st point)");
      } else if (kind === "pitchfork" || kind === "pitchfan") {
        setHint("Click baseline start (1st point)");
      } else if (kind === "fibCircles" || kind === "fibSpeedArcs") {
        setHint(
          kind === "fibSpeedArcs"
            ? "Click arc center (1st point)"
            : "Click circle center (1st point)",
        );
      } else if (kind === "path") {
        setHint("Click first point");
      } else if (isFreehandDrawTool(props.tool)) {
        setHint("Drag to highlight · release to finish");
      } else if (props.tool === "anchoredVp") {
        setHint("Click anchor bar for volume profile");
      } else if (props.tool === "fixedRangeVp") {
        setHint("Click range start (1st point)");
      } else if (kind === "sineLine" || kind === "fibSpiral" || kind === "fibWedge" || kind === "sector") {
        setHint("Click first point");
      } else if (isPatternDrawTool(props.tool)) {
        const spec = patternSpecForTool(props.tool)!;
        setHint(`${spec.name}: click point ${spec.labels[0]} (1/${spec.count})`);
      } else if (kind === "polyline") {
        setHint("Click first point · Enter to finish");
      } else if (kind === "arrow") {
        setHint("Click tail (1st point) · second click sets arrow head");
      } else if (kind === "callout") {
        setHint("Click arrow tip (1st point)");
      } else {
        setHint("Click first point");
      }
    } else if (isZoom) {
      setHint("Click zoom in · Shift+click zoom out");
    } else if (isPickDrawTool(props.tool)) {
      setHint("Click drawing to select · drag to move · Delete removes");
    } else {
      setHint("");
    }
  }, [props.tool, drawingMode, isZoom]);

  const beginMoveDrawing = (id: string, client: { x: number; y: number }) => {
    const chart = chartRef.current;
    const series = mainRef.current;
    const p = propsRef.current;
    if (!chart || !series || p.lockDrawings || !p.onReplaceDrawings) return;
    const d = p.drawings.find((x) => x.id === id);
    if (!d || d.locked || d.hidden) return;
    const rect = chart.chartElement().getBoundingClientRect();
    const anchorChart = screenToChart(chart, series, {
      x: client.x - rect.left,
      y: client.y - rect.top,
    });
    if (!anchorChart) return;
    dragRef.current = {
      id,
      origin: cloneDrawing(d),
      anchorChart,
      undoBase: p.drawings,
    };
    p.onSelectDrawing?.(id);
  };

  // Drop LW series when symbol/interval changes or feed clears (avoid stale geometry).
  useEffect(() => {
    if (!ready || !chartRef.current) return;
    const chart = chartRef.current;
    if (props.bars.length) return;
    disposeSeriesBundle(chart, {
      main: mainRef.current ?? undefined,
      vol: volRef.current ?? undefined,
      extras: extraRefs.current,
    });
    mainRef.current = null;
    volRef.current = null;
    extraRefs.current = [];
    const vk = `${props.symbol}\u0000${props.interval}`;
    viewportKeyRef.current = vk;
    setViewTick((n) => n + 1);
  }, [ready, props.bars.length, props.symbol, props.interval]);

  // Rebuild volume / indicators / compare when data identity changes (not pure style).
  useEffect(() => {
    if (!ready || !chartRef.current || !props.bars.length) return;
    const chart = chartRef.current;
    const seq = ++indicatorRebuildSeqRef.current;
    let cancelled = false;

    (async () => {
      const stepSec = intervalToSeconds(props.interval);
      displayBarsRef.current = mapBarsForSessionBreaks(
        props.bars,
        stepSec,
        sessionBreaks,
      );
      const indicatorPre = await precomputeWorkerIndicators(
        props.bars,
        props.indicators,
      );
      if (cancelled || seq !== indicatorRebuildSeqRef.current) return;

      const bundle = rebuildSeries(
        chart,
        { ...props, sessionBreaks, indicatorPre },
        {
          main: mainRef.current ?? undefined,
          vol: volRef.current ?? undefined,
          extras: extraRefs.current,
        },
      );
      mainRef.current = bundle.main;
      volRef.current = bundle.vol;
      extraRefs.current = bundle.extras;
      prevStyleRef.current = props.chartStyle;
      bundle.main.applyOptions({
        lastValueVisible: lastPriceLine,
        priceLineVisible: lastPriceLine,
      });
      const vk = `${props.symbol}\u0000${props.interval}`;
      if (viewportKeyRef.current !== vk) {
        viewportKeyRef.current = vk;
        applyDefaultViewport(props.bars.length);
      }
      setViewTick((n) => n + 1);

      const display = prepareMainBars(displayBarsRef.current, props.chartStyle);
      const last = display[display.length - 1];
      const prev = display[display.length - 2] ?? last;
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
    lastPriceLine,
    sessionBreaks,
  ]);

  const styleBootSkipRef = useRef(true);
  // Pure chart-style toggle: swap main series only (keep vol + indicators + compare).
  useEffect(() => {
    if (styleBootSkipRef.current) {
      styleBootSkipRef.current = false;
      return;
    }
    if (!ready || !chartRef.current || !props.bars.length || !mainRef.current) return;
    const stepSec = intervalToSeconds(props.interval);
    displayBarsRef.current = mapBarsForSessionBreaks(
      props.bars,
      stepSec,
      sessionBreaks,
    );
    const prevStyle = prevStyleRef.current;
    const patched = patchMainSeriesStyle(
      chartRef.current,
      mainRef.current,
      props.bars,
      prevStyle,
      props.chartStyle,
    );
    const main =
      patched ??
      restyleMainSeries(
        chartRef.current,
        { bars: props.bars, chartStyle: props.chartStyle, interval: props.interval, sessionBreaks },
        mainRef.current,
      );
    mainRef.current = main;
    prevStyleRef.current = props.chartStyle;
    main.applyOptions({
      lastValueVisible: lastPriceLine,
      priceLineVisible: lastPriceLine,
    });
    setViewTick((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.chartStyle]);

  // Crosshair visibility
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({
      crosshair: {
        mode: crosshair ? CrosshairMode.Normal : CrosshairMode.Hidden,
      },
    });
    setViewTick((n) => n + 1);
  }, [ready, crosshair]);

  // Last price line on main series
  useEffect(() => {
    const s = mainRef.current;
    if (!s) return;
    s.applyOptions({
      lastValueVisible: lastPriceLine,
      priceLineVisible: lastPriceLine,
    });
  }, [ready, lastPriceLine, viewTick]);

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
    const hasCompare =
      (props.compareBars?.length ?? 0) > 0 || (props.compareSymbols?.length ?? 0) > 0;
    applyComparePriceScale(chart, {
      pctScale: props.pctScale,
      hasCompare,
      invertScale: props.invertScale,
      autoScale: props.autoScale,
      dualAxis: props.compareDualAxis,
    });
    setViewTick((n) => n + 1);
  }, [
    ready,
    props.logScale,
    props.pctScale,
    props.invertScale,
    props.autoScale,
    props.compareBars,
    props.compareSymbols,
    props.compareDualAxis,
  ]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const tz = props.chartTimeZone as ChartTimezone | undefined;
    if (!tz) return;
    chart.applyOptions({
      localization: localizationForTimezone(tz),
    });
  }, [ready, props.chartTimeZone]);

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
      const style = propsRef.current.chartStyle;
      const stepSec = intervalToSeconds(propsRef.current.interval);
      displayBarsRef.current = mapBarsForSessionBreaks(
        bars,
        stepSec,
        sessionBreaks,
      );
      const display = prepareMainBars(displayBarsRef.current, style);
      const show = display[display.length - 1] ?? last;
      try {
        if (usesClosePointUpdate(style)) {
          (mainRef.current as ISeriesApi<"Line">).update({
            time: show.time,
            value: show.close,
          });
        } else {
          (mainRef.current as ISeriesApi<"Candlestick">).update(show);
        }
        volRef.current?.update({
          time: show.time,
          value: show.volume,
          color:
            show.close >= show.open ? "rgba(8,153,129,0.45)" : "rgba(242,54,69,0.45)",
        });
      } catch {
        /* */
      }
      const prev = display[display.length - 2] ?? show;
      propsRef.current.onOhlc?.({
        o: show.open,
        h: show.high,
        l: show.low,
        c: show.close,
        v: show.volume,
        chg: prev ? ((show.close - prev.close) / prev.close) * 100 : 0,
      });
      setViewTick((n) => n + 1);
    }, 900);
    return () => clearInterval(id);
  }, [props.live, ready, sessionBreaks]);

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
      // fitContent honors timeScale.minBarSpacing (0.5) — full zoom-out on long series
      ts.fitContent();
      requestAnimationFrame(() => setViewTick((n) => n + 1));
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
    requestAnimationFrame(() => setViewTick((n) => n + 1));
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

  const chart = ready ? chartRef.current : null;
  const series = ready ? mainRef.current : null;

  function captureVisibleVpRange(): { from: number; to: number } | null {
    const c = chartRef.current;
    const bars = displayBarsRef.current;
    if (!c || !bars.length) return null;
    const vr = c.timeScale().getVisibleLogicalRange();
    if (!vr) return null;
    const i0 = Math.max(0, Math.floor(vr.from));
    const i1 = Math.min(bars.length - 1, Math.ceil(vr.to));
    const from = bars[i0]?.time as number;
    const to = bars[i1]?.time as number;
    if (from == null || to == null) return null;
    return { from, to };
  }

  function resolveVolumeProfileBins() {
    return menuVolumeProfileBins(
      volumeProfileMode,
      displayBarsRef.current,
      vpFromTime,
      vpToTime,
      vpAnchorTime,
    );
  }

  function menuVolumeProfileRightX(): number | null {
    if (!chart || volumeProfileMode !== "fixed" || vpFromTime == null || vpToTime == null) {
      return null;
    }
    const xA = chart.timeScale().timeToCoordinate(vpFromTime as Time);
    const xB = chart.timeScale().timeToCoordinate(vpToTime as Time);
    const plotW = chart.timeScale().width();
    if (xA == null && xB == null) return plotW;
    if (xA == null) return xB;
    if (xB == null) return xA;
    return Math.min(plotW, Math.max(xA, xB));
  }

  const setVolumeProfileModeAndCapture = (mode: VolumeProfileMode) => {
    if (mode === "fixed") {
      const r = captureVisibleVpRange();
      if (r) {
        setVpFromTime(r.from);
        setVpToTime(r.to);
      }
    } else if (mode === "anchored") {
      const r = captureVisibleVpRange();
      if (r) setVpAnchorTime(r.from);
    }
    setVolumeProfileMode(mode);
    setViewTick((n) => n + 1);
  };

  const vpBins = resolveVolumeProfileBins();

  const exportProfileBins = () => {
    const bins = resolveVolumeProfileBins();
    const last = displayBarsRef.current[displayBarsRef.current.length - 1];
    const sessionUtcDay = last
      ? utcDayKey(last.time as number)
      : utcDayKey(Math.floor(Date.now() / 1000));
    downloadProfileBinsJson(bins, { symbol: props.symbol, sessionUtcDay });
  };

  const visibleDrawings = props.drawings.filter((d) => !d.hidden);

  const overlayDrawings =
    props.hideDrawings || !chart
      ? []
      : decimateDrawingsForViewport(
          visibleDrawings,
          displayBarsRef.current,
          chart.timeScale().getVisibleLogicalRange(),
          hostRef.current?.clientWidth ?? 0,
          props.selectedDrawingId,
        );

  const selectedVpFixed = props.drawings.find(
    (d) => d.id === props.selectedDrawingId && d.kind === "vpFixed",
  );
  const bucketPaneBins = selectedVpFixed
    ? profileBinsForDrawing(selectedVpFixed, displayBarsRef.current)
    : [];

  return (
    <div
      className={`chart-wrap lena-chart${drawingMode || isZoom ? " is-drawing" : ""}${props.replay?.enabled && props.replay.hideFuture ? " is-replay" : ""}`}
      onContextMenu={onContextMenu}
    >
      <div ref={hostRef} className="chart-host" />

      <IndicatorLegend
        symbol={props.symbol}
        interval={props.interval}
        compareSymbols={props.compareSymbols}
        live={props.live}
        ohlc={props.ohlc}
        magnet={props.magnet}
        indicators={props.indicators}
        onRemove={(id) => props.onRemoveIndicator?.(id)}
        onToggleVisible={(id) => props.onToggleIndicatorVisible?.(id)}
        onUpdate={(id, patch) => props.onUpdateIndicator?.(id, patch)}
        onReorder={(fromId, toId) => props.onReorderIndicators?.(fromId, toId)}
        onRemoveCompare={(sym) => props.onRemoveCompareSymbol?.(sym)}
        onReorderCompare={(fromSym, toSym) => props.onReorderCompareSymbols?.(fromSym, toSym)}
      />

      <SessionGapBands
        chart={chart}
        series={series}
        sourceBars={props.bars}
        displayBars={displayBarsRef.current}
        interval={props.interval}
        enabled={sessionBreaks}
        version={viewTick}
      />

      {hint && <div className="draw-hint">{hint}</div>}

      <TimeRangeBar active={range} onPick={applyRange} />

      <ReplayScrubber
        enabled={Boolean(props.replay?.enabled)}
        cursor={props.replay?.cursor ?? 0}
        barCount={props.replay?.barCount ?? 0}
        onScrub={(i) => props.replay?.onScrub(i)}
      />

      <PriceScaleDock
        logScale={props.logScale}
        pctScale={props.pctScale}
        invertScale={props.invertScale}
        autoScale={props.autoScale}
        crosshair={crosshair}
        lastPriceLine={lastPriceLine}
        sessionBreaks={sessionBreaks}
        sessionVolumeProfile={volumeProfileMode === "session"}
        volumeProfileMode={volumeProfileMode}
        onLogScale={(v) => props.onLogScale?.(v)}
        onPctScale={(v) => props.onPctScale?.(v)}
        onInvertScale={(v) => props.onInvertScale?.(v)}
        onAutoScale={(v) => props.onAutoScale?.(v)}
        onCrosshair={setCrosshair}
        onLastPriceLine={setLastPriceLine}
        onSessionBreaks={setSessionBreaks}
        onSessionVolumeProfile={(on) =>
          setVolumeProfileModeAndCapture(on ? "session" : "off")
        }
        onVolumeProfileMode={setVolumeProfileModeAndCapture}
        onExportProfileBins={exportProfileBins}
        onReset={() => {
          props.onAutoScale?.(true);
          props.onLogScale?.(false);
          props.onPctScale?.(false);
          props.onInvertScale?.(false);
          setCrosshair(true);
          setLastPriceLine(true);
          setSessionBreaks(DEFAULT_SCALE_PREFS.sessionBreaks);
          setVolumeProfileMode(DEFAULT_SCALE_PREFS.volumeProfileMode);
          setVpFromTime(undefined);
          setVpToTime(undefined);
          setVpAnchorTime(undefined);
        }}
      />

      <VolumeProfileHistogramOverlay
        chart={chart}
        series={series}
        bins={vpBins}
        enabled={volumeProfileMode !== "off"}
        version={viewTick}
        anchorRightX={menuVolumeProfileRightX()}
        className="session-vp"
      />

      <VolumeProfileDrawingOverlays
        chart={chart}
        series={series}
        drawings={props.hideDrawings ? [] : visibleDrawings}
        bars={displayBarsRef.current}
        version={viewTick}
      />

      <VolumeProfileBucketPane bins={bucketPaneBins} visible={bucketPaneBins.length > 0} />

      <DrawingLayer
        chart={chart}
        series={series}
        bars={displayBarsRef.current}
        drawings={overlayDrawings}
        draft={draftScreen}
        selectedId={props.selectedDrawingId ?? null}
        lockDrawings={props.lockDrawings}
        placing={drawingMode || isZoom || !!pending}
        version={viewTick + overlayDrawings.length}
        onSelect={(id) => props.onSelectDrawing?.(id)}
        onStartMove={beginMoveDrawing}
        onContextMenu={onContextMenu}
      />

      {ctx && (
        <ContextMenu x={ctx.x} y={ctx.y} items={ctxItems()} onClose={() => setCtx(null)} />
      )}
    </div>
  );
}
