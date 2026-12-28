import React, { lazy, Suspense, useState } from "react";
import { createPortal } from "react-dom";
import { parseTweetPaste } from "../lib/tweetTime";
import { formatTweetTimeUTC, tweetBarIndex, tweetTime } from "../lib/tweetTimeline";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "./canvasChart";
import { parseChannelVariant, regressionLineChartPoints } from "../lib/channelTools";
import { drawingVertices, isTextAnnotationTool, measureRangeStats } from "../lib/drawings";
import type { ChartPoint, Drawing, ScreenPoint } from "./types";
import { chartToScreen } from "./coords";
import { toolToKind as mapToolToKind } from "./toolToKind";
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
  MainPaneHeightContext,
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
import { BarsPatternNode, DrawingChartContext } from "./drawingLayerGhost";
import { ForecastToolsNode } from "./drawingLayerForecast";
import { CircleNode, GannSquareFixedNode, TrianglePatternNode } from "./drawingLayerDedicated";
import { forecastVariant } from "../lib/forecastGeometry";
import { useOffscreenDrawingLayer } from "./useOffscreenDrawingLayer";
import { AnchoredVwapNode } from "./drawingLayerVwap";

const OPEN_TWEET_PREVIEW = "lena-open-tweet-preview";
const LazyTweetPreview = lazy(() =>
  import("../components/TweetPreview").then((m) => ({ default: m.TweetPreview })),
);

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
  const { active: offscreen, svgRef, canvasRef } = useOffscreenDrawingLayer();
  const [tweetPreview, setTweetPreview] = useState<string | null>(null);
  const previewDrawing = tweetPreview
    ? drawings.find((d) => d.id === tweetPreview && d.kind === "tweet" && !d.hidden)
    : undefined;
  const previewParsed = previewDrawing && !previewDrawing.tweet && previewDrawing.url
    ? parseTweetPaste(previewDrawing.url)
    : null;
  const previewTweet = previewDrawing?.tweet ?? (
    previewDrawing && previewParsed?.tweetId && previewParsed.url && previewParsed.timeSec != null
      ? {
          id: previewParsed.tweetId,
          url: previewParsed.url,
          text: previewDrawing.text ?? "",
          postedAt: previewParsed.timeSec,
        }
      : undefined
  );

  const validDraft = draft && isFinitePoint(draft.a) && isFinitePoint(draft.b) ? draft : null;

  return (
    <>
    {offscreen && (
      <canvas
        ref={canvasRef}
        className="chart-overlay draw-offscreen"
        aria-hidden="true"
        style={{ pointerEvents: "none", visibility: "hidden" }}
      />
    )}
    <svg
      ref={svgRef}
      className={`chart-overlay draw-svg${placing ? " placing" : " pick"}`}
      onContextMenu={
        placing
          ? undefined
          : (e) => {
              e.stopPropagation();
              onContextMenu(e);
            }
      }
    >
      <MainPaneHeightContext.Provider value={chart?.panes()[0]?.getHeight() ?? null}>
      <DrawingChartContext.Provider value={{ chart, series, bars }}>
      {chart &&
        series &&
        drawings.map((d) => {
          if (d.hidden) return null;
          const nodeLocked = lockDrawings || Boolean(d.locked);
          let renderDrawing = d;
          if (d.kind === "tweet" && d.tweet) {
            const time = tweetTime(d);
            const index = tweetBarIndex(bars, time);
            const candleTime = (index >= 0 ? bars[index]!.time : time) as ChartPoint["time"];
            renderDrawing = {
              ...d,
              a: { ...d.a, time: candleTime },
              b: { ...d.b, time: candleTime },
              points: undefined,
            };
          }
          let chartVerts = drawingVertices(renderDrawing);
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
              barsPattern={d.barsPattern}
              independentTweet={Boolean(d.tweet && !d.tweet.priceAnchored)}
              tweetTimestamp={d.kind === "tweet" ? tweetTime(d) : undefined}
              chartA={renderDrawing.a}
              chartB={renderDrawing.b}
              bars={bars}
              selected={selectedId === d.id}
              onSelect={() => onSelect(d.id)}
              onStartMove={
                d.kind !== "tweet" && !placing && !nodeLocked && onStartMove
                  ? (client) => onStartMove(d.id, client)
                  : undefined
              }
              onOpenTweet={
                d.kind === "tweet" && !placing
                  ? (element) => {
                      const event = new CustomEvent<Drawing>(OPEN_TWEET_PREVIEW, {
                        bubbles: true,
                        cancelable: true,
                        detail: d,
                      });
                      element.dispatchEvent(event);
                      setTweetPreview(event.defaultPrevented ? null : d.id);
                    }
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
            barsPattern={validDraft.barsPattern}
            chartA={validDraft.chartA}
            chartB={validDraft.chartB}
            chartVertices={validDraft.chartVertices}
            bars={bars}
            selected={false}
            ghost
          />
        </g>
      )}
      </DrawingChartContext.Provider>
      </MainPaneHeightContext.Provider>
    </svg>
      {previewDrawing && createPortal(
        <aside className="tweet-drop-card" aria-label="Tweet preview" role="status">
          <div className="tweet-drop-head">
            <strong>Tweet</strong>
            <button
              type="button"
              className="hdr-btn"
              aria-label="Dismiss tweet preview"
              onClick={() => setTweetPreview(null)}
            >
              ✕
            </button>
          </div>
          {previewTweet ? (
            <Suspense fallback={null}>
              <LazyTweetPreview
                id={previewTweet.id}
                url={previewTweet.url}
                text={previewTweet.text}
                content={previewTweet.content}
                note={previewTweet.note}
              />
            </Suspense>
          ) : (
            <p>{previewDrawing.text}</p>
          )}
          <div className="meta">
            Pinned on timeline {formatTweetTimeUTC(tweetTime(previewDrawing))}
          </div>
          {previewTweet && (
            <div className="tweet-drop-actions">
              <a href={previewTweet.url} target="_blank" rel="noopener noreferrer">
                Open original post
              </a>
            </div>
          )}
        </aside>,
        document.body,
      )}
    </>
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
  barsPattern?: Drawing["barsPattern"];
  independentTweet?: boolean;
  tweetTimestamp?: number;
  chartA?: ChartPoint;
  chartB?: ChartPoint;
  bars?: { time: UTCTimestamp }[];
  selected: boolean;
  ghost?: boolean;
  onSelect?: () => void;
  onStartMove?: (client: { x: number; y: number }) => void;
  onOpenTweet?: (element: Element) => void;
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
  barsPattern,
  independentTweet,
  tweetTimestamp,
  chartA,
  chartB,
  bars,
  selected,
  ghost,
  onSelect,
  onStartMove,
  onOpenTweet,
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
    ...(kind === "tweet"
      ? {
          className: "tweet-marker",
          draggable: false,
          onClick: (e: React.MouseEvent) => {
            if (ghost || e.button !== 0 || !onOpenTweet) return;
            e.stopPropagation();
            onOpenTweet(e.currentTarget);
          },
        }
      : {}),
  };

  const base = { a, b, color, sw, lineStyle, opacity, selected, hit };

  const forecast = forecastVariant(kind, text);
  if (forecast) {
    return (
      <ForecastToolsNode
        {...base}
        variant={forecast}
        vertices={verts}
        chartVertices={chartVertices}
        chartA={chartA}
        chartB={chartB}
        draft={ghost}
      />
    );
  }
  if (kind === "barsPattern") {
    return (
      <BarsPatternNode
        {...base}
        snapshot={barsPattern}
        chartA={chartA}
        chartB={chartB}
        draft={ghost}
      />
    );
  }
  if (kind === "horz") return <HorzLineNode {...base} />;
  if (kind === "horzRay") return <HorzRayNode {...base} />;
  if (kind === "crossLine") return <CrossLineNode {...base} />;
  if (kind === "vert" || kind === "tweet") {
    return <VertOrTweetNode {...base} kind={kind} text={text} independentTweet={independentTweet} tweetTimestamp={tweetTimestamp} chartA={chartA} />;
  }
  if (kind === "rect") return <RectNode {...base} />;
  if (kind === "rotatedRect") return <RotatedRectNode {...base} />;
  if (kind === "curve" || kind === "arc" || kind === "doubleCurve") {
    return <CurveShapeNode {...base} kind={kind} />;
  }
  if (kind === "ellipse") return <EllipseNode {...base} />;
  if (kind === "circle") return <CircleNode {...base} />;
  if (kind === "trianglePattern") return <TrianglePatternNode {...base} vertices={verts} />;
  if (kind === "gannSquareFixed") {
    return <GannSquareFixedNode {...base} chartA={chartA} chartB={chartB} draft={ghost} />;
  }
  if (kind === "triangle") return <TriangleNode {...base} />;
  if (kind === "polyline" || kind === "path") {
    return (
      <PolylinePatternNode
        {...base}
        directed={kind === "path"}
        draft={ghost}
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
  if (kind === "anchoredVwap") return <AnchoredVwapNode {...base} chartA={chartA} />;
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
  if (tool === "horzRay") return "horzRay";
  if (tool === "extended") return "extended";
  if (tool === "ellipse") return "ellipse";
  if (tool === "polyline") return "polyline";
  if (tool === "fibExt") return "fibExt";
  if (isTextAnnotationTool(tool)) return "text";
  return mapToolToKind(tool);
}
