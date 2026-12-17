import type React from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { parseChannelVariant, regressionLineChartPoints } from "../lib/channelTools";
import { drawingVertices, isTextAnnotationTool, measureRangeStats } from "../lib/drawings";
import type { ChartPoint, Drawing, ScreenPoint } from "./types";
import { chartToScreen } from "./coords";
import { AnnotationTextDrawing } from "./AnnotationTextDrawing";
import {
  extendLineEndpoints,
  finitePoints,
  isFinitePoint,
  sanitizeStrokeWidth,
  type DrawingDraft,
  type DrawingHitProps,
} from "./drawingLayerShared";
import {
  ArrowDrawingNode,
  CrossLineNode,
  ExtendedLineNode,
  HorzLineNode,
  HorzRayNode,
  RayLineNode,
  TrendLineNode,
  VertOrTweetNode,
} from "./drawingLayerLines";
import {
  CalloutNode,
  PositionBoxNode,
  VpAnchoredNode,
  VpFixedNode,
} from "./drawingLayerOverlays";
import {
  CurveShapeNode,
  EllipseNode,
  FreehandHighlightNode,
  PolylinePatternNode,
  RectNode,
  RotatedRectNode,
  SectorNode,
  SineLineNode,
  TriangleNode,
} from "./drawingLayerShapes";
import {
  FibChannelNode,
  FibCirclesNode,
  FibExtensionNode,
  FibRetracementNode,
  FibSpeedArcsNode,
  FibSpeedFanNode,
  FibSpiralNode,
  FibTimezoneNode,
  FibWedgeNode,
} from "./drawingLayerFib";
import {
  GannBoxNode,
  GannFanNode,
  ParallelChannelNode,
  PitchfanNode,
  PitchforkNode,
} from "./drawingLayerChannelsGann";
import { InfoLineNode, MeasureRangeNode, TrendAngleNode } from "./drawingLayerMeasure";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;
type CloseBar = { time: UTCTimestamp; close: number };

function hasFiniteClose(bar: { time: UTCTimestamp; close?: unknown }): bar is CloseBar {
  return typeof bar.close === "number" && Number.isFinite(bar.close);
}

export type DrawingLayerProps = {
  chart: IChartApi | null;
  series: AnySeries | null;
  bars: { time: UTCTimestamp }[];
  drawings: Drawing[];
  draft: DrawingDraft | null;
  selectedId: string | null;
  lockDrawings?: boolean;
  /** True while a draw/zoom tool is active — overlay must not steal chart clicks. */
  placing: boolean;
  version: number;
  onSelect: (id: string) => void;
  onStartMove?: (id: string, client: { x: number; y: number }) => void;
  onContextMenu: (e: React.MouseEvent) => void;
};

export function DrawingLayer({
  chart,
  series,
  bars,
  drawings,
  draft,
  selectedId,
  lockDrawings,
  placing,
  version,
  onSelect,
  onStartMove,
  onContextMenu,
}: DrawingLayerProps) {
  void version;

  const validDraft = draft && isFinitePoint(draft.a) && isFinitePoint(draft.b) ? draft : null;

  return (
    <svg
      className={`chart-overlay draw-svg${placing ? " placing" : " pick"}`}
      onContextMenu={placing ? undefined : onContextMenu}
    >
      {chart &&
        series &&
        drawings.map((d) => {
          if (d.hidden) return null;
          const nodeLocked = lockDrawings || Boolean(d.locked);
          let chartVerts = drawingVertices(d);
          if (d.kind === "parallel" && parseChannelVariant(d.text) === "regres") {
            const closeBars = (bars as { time: UTCTimestamp; close?: unknown }[]).filter(
              hasFiniteClose,
            );
            const fitted =
              closeBars.length >= 2
                ? regressionLineChartPoints(closeBars, d.a.time, d.b.time)
                : null;
            if (
              fitted &&
              Number.isFinite(fitted.a.price) &&
              Number.isFinite(fitted.b.price)
            ) {
              chartVerts = [fitted.a, fitted.b];
            }
          }
          const verts = chartVerts
            .map((cp) => chartToScreen(chart, series, cp, bars))
            .filter(isFinitePoint);
          const a = verts[0] ?? chartToScreen(chart, series, d.a, bars);
          const b = verts[verts.length - 1] ?? chartToScreen(chart, series, d.b, bars);
          if (!isFinitePoint(a) || !isFinitePoint(b)) return null;
          return (
            <DrawingNode
              key={d.id}
              kind={d.kind}
              a={a}
              b={b}
              vertices={verts.length >= 2 ? verts : undefined}
              chartVertices={chartVerts.length >= 2 ? chartVerts : undefined}
              color={d.color}
              strokeWidth={d.strokeWidth}
              lineStyle={d.lineStyle}
              extendLeft={d.extendLeft}
              extendRight={d.extendRight}
              text={d.text}
              chartA={d.a}
              chartB={d.b}
              bars={bars}
              selected={selectedId === d.id}
              onSelect={() => onSelect(d.id)}
              onStartMove={
                !placing && !nodeLocked && onStartMove
                  ? (client) => onStartMove(d.id, client)
                  : undefined
              }
            />
          );
        })}
      {validDraft && (
        <g className="ghost">
          <DrawingNode
            kind={validDraft.kind}
            a={validDraft.a}
            b={validDraft.b}
            vertices={finitePoints(validDraft.vertices)}
            color={validDraft.color}
            text={validDraft.text}
            chartA={validDraft.chartA}
            chartB={validDraft.chartB}
            bars={bars}
            selected={false}
            ghost
          />
        </g>
      )}
    </svg>
  );
}

type DrawingNodeProps = {
  kind: Drawing["kind"];
  a: ScreenPoint;
  b: ScreenPoint;
  vertices?: ScreenPoint[];
  chartVertices?: ChartPoint[];
  color: string;
  strokeWidth?: number;
  lineStyle?: Drawing["lineStyle"];
  extendLeft?: boolean;
  extendRight?: boolean;
  text?: string;
  chartA?: ChartPoint;
  chartB?: ChartPoint;
  bars?: { time: UTCTimestamp }[];
  selected: boolean;
  ghost?: boolean;
  onSelect?: () => void;
  onStartMove?: (client: { x: number; y: number }) => void;
};

function DrawingNode({
  kind,
  a,
  b,
  vertices,
  chartVertices,
  color,
  strokeWidth,
  lineStyle,
  extendLeft,
  extendRight,
  text,
  chartA,
  chartB,
  bars,
  selected,
  ghost,
  onSelect,
  onStartMove,
}: DrawingNodeProps) {
  if (!isFinitePoint(a) || !isFinitePoint(b)) return null;

  const safeVerts = vertices ? finitePoints(vertices) : undefined;
  const verts = safeVerts && safeVerts.length >= 2 ? safeVerts : undefined;
  const sw = sanitizeStrokeWidth(strokeWidth, selected);
  const opacity = ghost ? 0.8 : 1;
  const { lineA, lineB } = extendLineEndpoints(kind, a, b, extendLeft, extendRight);

  const hit: DrawingHitProps = {
    onPointerDown: (e: React.PointerEvent) => {
      if (ghost || !onSelect) return;
      if (e.button === 0) {
        e.stopPropagation();
        onSelect();
        onStartMove?.({ x: e.clientX, y: e.clientY });
      } else if (e.button === 2) {
        onSelect();
      }
    },
  };

  const base = { a, b, color, sw, lineStyle, opacity, selected, hit };

  if (kind === "horz") return <HorzLineNode {...base} />;
  if (kind === "horzRay") return <HorzRayNode {...base} />;
  if (kind === "crossLine") return <CrossLineNode {...base} />;
  if (kind === "vert" || kind === "tweet") {
    return <VertOrTweetNode {...base} kind={kind} text={text} />;
  }
  if (kind === "rect") return <RectNode {...base} />;
  if (kind === "rotatedRect") return <RotatedRectNode {...base} />;
  if (kind === "curve" || kind === "arc" || kind === "doubleCurve") {
    return <CurveShapeNode {...base} kind={kind} />;
  }
  if (kind === "ellipse") return <EllipseNode {...base} />;
  if (kind === "triangle") return <TriangleNode {...base} />;
  if (kind === "polyline" || kind === "path") {
    return (
      <PolylinePatternNode
        {...base}
        vertices={verts}
        chartVertices={chartVertices}
        text={text}
      />
    );
  }
  if (kind === "highlight") {
    return <FreehandHighlightNode {...base} vertices={verts} text={text} />;
  }
  if (kind === "fibWedge") return <FibWedgeNode {...base} />;
  if (kind === "fibSpiral") return <FibSpiralNode {...base} />;
  if (kind === "sineLine") return <SineLineNode {...base} />;
  if (kind === "sector") return <SectorNode {...base} />;
  if (kind === "vpFixed") return <VpFixedNode {...base} />;
  if (kind === "vpAnchored") return <VpAnchoredNode {...base} />;
  if (kind === "fibSpeedArcs") return <FibSpeedArcsNode {...base} />;
  if (kind === "fibSpeed") return <FibSpeedFanNode {...base} />;
  if (kind === "fibTimezone") return <FibTimezoneNode {...base} text={text} />;
  if (kind === "fibCircles") return <FibCirclesNode {...base} />;
  if (kind === "fib") return <FibRetracementNode {...base} />;
  if (kind === "fibExt") return <FibExtensionNode {...base} vertices={verts} />;
  if (kind === "parallel") {
    return <ParallelChannelNode {...base} vertices={verts} text={text} />;
  }
  if (kind === "fibChannel") return <FibChannelNode {...base} vertices={verts} />;
  if (kind === "pitchfork") return <PitchforkNode {...base} vertices={verts} text={text} />;
  if (kind === "pitchfan") return <PitchfanNode {...base} vertices={verts} />;
  if (kind === "gannFan") return <GannFanNode {...base} />;
  if (kind === "gannBox" || kind === "gannSquare") {
    return <GannBoxNode {...base} kind={kind} />;
  }
  if (kind === "text") {
    return (
      <AnnotationTextDrawing anchor={a} color={color} text={text} opacity={opacity} hit={hit} />
    );
  }
  if (kind === "callout") return <CalloutNode {...base} text={text} />;
  if (kind === "info") {
    const stats = chartA && chartB && bars ? measureRangeStats(chartA, chartB, bars) : null;
    return (
      <InfoLineNode
        a={a}
        b={b}
        stats={stats}
        color={color}
        sw={sw}
        opacity={opacity}
        selected={selected}
        hit={hit}
      />
    );
  }
  if (kind === "trendAngle") {
    return (
      <TrendAngleNode
        a={a}
        b={b}
        color={color}
        sw={sw}
        opacity={opacity}
        selected={selected}
        hit={hit}
      />
    );
  }
  if (kind === "measure") {
    const stats = chartA && chartB && bars ? measureRangeStats(chartA, chartB, bars) : null;
    return (
      <MeasureRangeNode
        a={a}
        b={b}
        stats={stats}
        opacity={opacity}
        selected={selected}
        hit={hit}
      />
    );
  }
  if (kind === "long" || kind === "short") {
    return <PositionBoxNode {...base} kind={kind} text={text} />;
  }
  if (kind === "ray") return <RayLineNode {...base} lineA={lineA} lineB={lineB} />;
  if (kind === "extended") return <ExtendedLineNode {...base} text={text} />;
  if (kind === "arrow") return <ArrowDrawingNode {...base} text={text} />;
  return <TrendLineNode {...base} lineA={lineA} lineB={lineB} />;
}

export function toolToKind(tool: string): Drawing["kind"] {
  if (tool === "horz") return "horz";
  if (tool === "horzRay") return "horzRay";
  if (tool === "vert") return "vert";
  if (tool === "crossLine") return "crossLine";
  if (tool === "ellipse") return "ellipse";
  if (tool === "triangle") return "triangle";
  if (tool === "polyline") return "polyline";
  if (tool === "path") return "path";
  if (
    tool === "abcdPattern" ||
    tool === "xabcdPattern" ||
    tool === "cypherPattern" ||
    tool === "threeDrives" ||
    tool === "headShoulders" ||
    tool === "elliottImpulse" ||
    tool === "elliottCorrection" ||
    tool === "elliottTriangle" ||
    tool === "elliottDoubleCombo" ||
    tool === "elliottTripleCombo" ||
    tool === "timeCycles" ||
    tool === "cyclicLines"
  ) {
    return "polyline";
  }
  if (tool === "rect") return "rect";
  if (tool === "rotatedRect") return "rotatedRect";
  if (tool === "curve") return "curve";
  if (tool === "arc") return "arc";
  if (tool === "doubleCurve") return "doubleCurve";
  if (tool === "fibExt") return "fibExt";
  if (tool === "fibChannel") return "fibChannel";
  if (tool === "fibCircles") return "fibCircles";
  if (tool === "fibSpiral") return "fibSpiral";
  if (tool === "fibWedge") return "fibWedge";
  if (tool === "fibSpeedArcs") return "fibSpeedArcs";
  if (tool === "fibSpeed") return "fibSpeed";
  if (tool === "fibTimezone") return "fibTimezone";
  if (tool.startsWith("fib")) return "fib";
  if (tool === "sineLine") return "sineLine";
  if (tool === "sector") return "sector";
  if (tool === "fixedRangeVp") return "vpFixed";
  if (tool === "anchoredVp") return "vpAnchored";
  if (tool === "highlighter" || tool === "brush") return "highlight";
  if (tool === "pitchfan") return "pitchfan";
  if (tool === "gannFan") return "gannFan";
  if (tool === "gannBox") return "gannBox";
  if (tool === "gannSquare" || tool === "gann") return "gannSquare";
  if (
    tool === "pitchfork" ||
    tool === "schiff" ||
    tool === "modifiedSchiff" ||
    tool === "insidePitchfork"
  ) {
    return "pitchfork";
  }
  if (tool === "parallel" || tool === "disjoint" || tool === "flatTop" || tool === "regres") {
    return "parallel";
  }
  if (tool === "fibTrendTime") return "fibTimezone";
  if (tool === "info") return "info";
  if (tool === "trendAngle") return "trendAngle";
  if (tool === "measure") return "measure";
  if (tool === "longPosition" || tool === "forecast") return "long";
  if (tool === "shortPosition") return "short";
  if (tool === "projection" || tool === "ghostFeed") return "extended";
  if (tool === "callout") return "callout";
  if (isTextAnnotationTool(tool)) return "text";
  if (tool === "extended") return "extended";
  if (tool === "ray") return "ray";
  if (tool.startsWith("arrow") || tool === "flag") return "arrow";
  if (tool === "tweetPin") return "tweet";
  return "trend";
}
