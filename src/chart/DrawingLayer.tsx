import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { parsePatternDrawingText } from "../lib/patternTools";
import { patternRatioLabels, patternShowsRatios } from "../lib/patternRatios";
import { isGhostFeedDrawing } from "../lib/forecastTools";
import {
  drawingVertices,
  isTextAnnotationTool,
  measureRangeStats,
  fibChannelRailPoint,
  fibCirclesMaxRadius,
  fibSpeedArcsSvgPaths,
  fibSpeedFanSegments,
  fibSpiralScreenPoints,
  fibTimeScreenLineXs,
  fibWedgeSegments,
  trendAngleDegrees,
  gannBoxGridLines,
  gannFanSegments,
  parallelChannelOffset,
  sectorSvgPath,
  sineLineScreenPoints,
  pitchfanFanSegments,
  pitchforkTineSegments,
  segmentAt,
  timeCycleScreenLineXs,
  cyclicLinesScreenLineYs,
} from "../lib/drawings";
import {
  FIB_EXTENSION_LEVELS,
  FIB_LEVELS,
  type ChartPoint,
  type Drawing,
  type ScreenPoint,
} from "./types";
import { chartToScreen } from "./coords";
import { AnnotationTextDrawing } from "./AnnotationTextDrawing";
import {
  arcSvgPath,
  curveSvgPath,
  doubleCurveSvgPath,
  rotatedRectCorners,
  rotatedRectPolygonAttr,
} from "../lib/shapeGeometry";
import {
  disjointChannelRails,
  flatTopChannelRails,
  parseChannelVariant,
  parseFibTimeVariant,
  parsePitchforkVariant,
  regressionLineChartPoints,
} from "../lib/channelTools";
import {
  parsePositionMeta,
  positionRewardScreenY,
  positionRLabel,
} from "../lib/positionTools";
import { parseFreehandStroke } from "../lib/freehandStroke";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;

type Props = {
  chart: IChartApi | null;
  series: AnySeries | null;
  bars: { time: UTCTimestamp }[];
  drawings: Drawing[];
  draft: {
    a: ScreenPoint;
    b: ScreenPoint;
    kind: Drawing["kind"];
    color: string;
    text?: string;
    chartA?: ChartPoint;
    chartB?: ChartPoint;
    /** Confirmed verts + cursor (polyline / path draft). */
    vertices?: ScreenPoint[];
  } | null;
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
}: Props) {
  void version;

  return (
    <svg
      className={`chart-overlay draw-svg${placing ? " placing" : " pick"}`}
      onContextMenu={placing ? undefined : onContextMenu}
    >
      {chart &&
        series &&
        drawings.map((d) => {
          const nodeLocked = lockDrawings || Boolean(d.locked);
          let chartVerts = drawingVertices(d);
          if (d.kind === "parallel" && parseChannelVariant(d.text) === "regres") {
            const fitted = regressionLineChartPoints(
              bars as { time: UTCTimestamp; close: number }[],
              d.a.time,
              d.b.time,
            );
            if (fitted) chartVerts = [fitted.a, fitted.b];
          }
          const verts = chartVerts
            .map((cp) => chartToScreen(chart, series, cp, bars))
            .filter((p): p is ScreenPoint => p != null);
          const a = verts[0] ?? chartToScreen(chart, series, d.a, bars);
          const b = verts[verts.length - 1] ?? chartToScreen(chart, series, d.b, bars);
          if (!a || !b) return null;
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
      {draft && (
        <g className="ghost">
          <DrawingNode
            kind={draft.kind}
            a={draft.a}
            b={draft.b}
            vertices={draft.vertices}
            color={draft.color}
            text={draft.text}
            chartA={draft.chartA}
            chartB={draft.chartB}
            bars={bars}
            selected={false}
            ghost
          />
        </g>
      )}
    </svg>
  );
}

function strokeDash(style: Drawing["lineStyle"] | undefined): string | undefined {
  if (style === "dashed") return "8 5";
  if (style === "dotted") return "2 4";
  return undefined;
}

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
}: {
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
}) {
  const sw = strokeWidth ?? (selected ? 2 : 1.25);
  const opacity = ghost ? 0.8 : 1;
  // Prefer extended anchors when the properties panel asks to stretch a segment.
  if ((extendLeft || extendRight) && (kind === "trend" || kind === "ray" || kind === "extended")) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const EXT = 4000;
    if (extendLeft || kind === "extended") {
      a = { x: a.x - ux * EXT, y: a.y - uy * EXT };
    }
    if (extendRight || kind === "ray" || kind === "extended") {
      b = { x: b.x + ux * EXT, y: b.y + uy * EXT };
    }
  }
  const hit = {
    onPointerDown: (e: React.PointerEvent) => {
      if (ghost || !onSelect) return;
      e.stopPropagation();
      onSelect();
      onStartMove?.({ x: e.clientX, y: e.clientY });
    },
  };

  if (kind === "horz") {
    return (
      <g opacity={opacity} {...hit}>
        <line x1={0} y1={a.y} x2="100%" y2={a.y} stroke="transparent" strokeWidth={12} />
        <line
          x1={0}
          y1={a.y}
          x2="100%"
          y2={a.y}
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={strokeDash(lineStyle)}
        />
      </g>
    );
  }
  if (kind === "horzRay") {
    return (
      <g opacity={opacity} {...hit}>
        <line x1={a.x} y1={a.y} x2="100%" y2={a.y} stroke="transparent" strokeWidth={12} />
        <line
          x1={a.x}
          y1={a.y}
          x2="100%"
          y2={a.y}
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={strokeDash(lineStyle)}
        />
        <circle cx={a.x} cy={a.y} r={3} fill={color} />
      </g>
    );
  }
  if (kind === "crossLine") {
    return (
      <g opacity={opacity} {...hit}>
        <line x1={0} y1={a.y} x2="100%" y2={a.y} stroke="transparent" strokeWidth={12} />
        <line x1={a.x} y1={0} x2={a.x} y2="100%" stroke="transparent" strokeWidth={12} />
        <line
          x1={0}
          y1={a.y}
          x2="100%"
          y2={a.y}
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={strokeDash(lineStyle)}
        />
        <line
          x1={a.x}
          y1={0}
          x2={a.x}
          y2="100%"
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={strokeDash(lineStyle)}
        />
        <circle cx={a.x} cy={a.y} r={3} fill={color} />
      </g>
    );
  }
  if (kind === "vert" || kind === "tweet") {
    return (
      <g opacity={opacity} {...hit}>
        <line x1={a.x} y1={0} x2={a.x} y2="100%" stroke="transparent" strokeWidth={12} />
        <line
          x1={a.x}
          y1={0}
          x2={a.x}
          y2="100%"
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={kind === "tweet" ? "4 3" : undefined}
        />
        {kind === "vert" && <circle cx={a.x} cy={a.y} r={3} fill={color} />}
        {kind === "tweet" && (
          <>
            <circle cx={a.x} cy={Math.min(a.y, b.y) + 14} r={5} fill={color} />
            <text
              x={a.x + 8}
              y={Math.min(a.y, b.y) + 18}
              fill={color}
              fontSize={11}
              fontFamily="inherit"
            >
              {text?.slice(0, 42) || "Tweet"}
            </text>
          </>
        )}
      </g>
    );
  }
  if (kind === "rect") {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const w = Math.abs(b.x - a.x);
    const h = Math.abs(b.y - a.y);
    return (
      <g opacity={opacity} {...hit}>
        <rect x={x} y={y} width={w} height={h} fill="transparent" stroke="transparent" strokeWidth={12} />
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill="rgba(124,77,255,0.1)"
          stroke={color}
          strokeWidth={sw}
          pointerEvents="none"
        />
      </g>
    );
  }
  if (kind === "rotatedRect") {
    const corners = rotatedRectCorners(a, b);
    const poly = rotatedRectPolygonAttr(corners);
    return (
      <g opacity={opacity} {...hit}>
        <polygon points={poly} fill="transparent" stroke="transparent" strokeWidth={12} />
        <polygon
          points={poly}
          fill="rgba(124,77,255,0.1)"
          stroke={color}
          strokeWidth={sw}
          pointerEvents="none"
        />
      </g>
    );
  }
  if (kind === "curve" || kind === "arc" || kind === "doubleCurve") {
    const d =
      kind === "curve" ? curveSvgPath(a, b) : kind === "arc" ? arcSvgPath(a, b) : doubleCurveSvgPath(a, b);
    return (
      <g opacity={opacity} {...hit}>
        <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
        <path d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" pointerEvents="none" />
      </g>
    );
  }
  if (kind === "ellipse") {
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const rx = Math.abs(b.x - a.x) / 2;
    const ry = Math.abs(b.y - a.y) / 2;
    return (
      <g opacity={opacity} {...hit}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="transparent" stroke="transparent" strokeWidth={12} />
        <ellipse
          cx={cx}
          cy={cy}
          rx={rx}
          ry={ry}
          fill="rgba(124,77,255,0.1)"
          stroke={color}
          strokeWidth={sw}
          pointerEvents="none"
        />
      </g>
    );
  }
  if (kind === "triangle") {
    const midX = (a.x + b.x) / 2;
    const points = `${midX},${Math.min(a.y, b.y)} ${b.x},${Math.max(a.y, b.y)} ${a.x},${Math.max(a.y, b.y)}`;
    return (
      <polygon
        points={points}
        fill="rgba(124,77,255,0.1)"
        stroke={color}
        strokeWidth={sw}
        opacity={opacity}
        {...hit}
      />
    );
  }
  if (kind === "polyline" || kind === "path") {
    const pts = vertices && vertices.length >= 2 ? vertices : [a, b];
    const flat = pts.map((p) => `${p.x},${p.y}`).join(" ");
    const pattern = parsePatternDrawingText(text);
    const labels = pattern?.labels ?? [];
    const hsNeck =
      pattern?.tool === "headShoulders"
        ? pts.length >= 7
          ? [pts[2], pts[4]]
          : pts.length >= 4
            ? [pts[1], pts[3]]
            : null
        : null;
    const ratioLabs =
      pattern && patternShowsRatios(pattern.tool) && chartVertices && chartVertices.length >= 3
        ? patternRatioLabels(pattern.tool, chartVertices, pts)
        : [];
    const timeCycleXs =
      pattern?.tool === "timeCycles" && pts.length >= 2
        ? timeCycleScreenLineXs(pts[0], pts[1])
        : null;
    const cyclicYs =
      pattern?.tool === "cyclicLines" && pts.length >= 2
        ? cyclicLinesScreenLineYs(pts[0], pts[1])
        : null;
    return (
      <g opacity={opacity} {...hit}>
        {cyclicYs && (
          <>
            {cyclicYs.map((ly, i) => (
              <line
                key={`cl-h-${i}`}
                x1={0}
                y1={ly}
                x2="100%"
                y2={ly}
                stroke="transparent"
                strokeWidth={12}
              />
            ))}
            {cyclicYs.map((ly, i) => (
              <line
                key={`cl-v-${i}`}
                x1={0}
                y1={ly}
                x2="100%"
                y2={ly}
                stroke={color}
                strokeWidth={1}
                strokeDasharray="4 4"
                opacity={0.9}
                pointerEvents="none"
              />
            ))}
            <line
              x1={pts[0].x}
              y1={pts[0].y}
              x2={pts[1].x}
              y2={pts[1].y}
              stroke={color}
              strokeWidth={sw}
              strokeDasharray="6 4"
              opacity={0.75}
              pointerEvents="none"
            />
          </>
        )}
        {timeCycleXs && (
          <>
            {timeCycleXs.map((lx, i) => (
              <line
                key={`tc-${i}`}
                x1={lx}
                y1={0}
                x2={lx}
                y2="100%"
                stroke="transparent"
                strokeWidth={12}
              />
            ))}
            {timeCycleXs.map((lx, i) => (
              <line
                key={`tc-v-${i}`}
                x1={lx}
                y1={0}
                x2={lx}
                y2="100%"
                stroke={color}
                strokeWidth={1}
                strokeDasharray="4 4"
                opacity={0.9}
                pointerEvents="none"
              />
            ))}
            <line
              x1={pts[0].x}
              y1={pts[0].y}
              x2={pts[1].x}
              y2={pts[1].y}
              stroke={color}
              strokeWidth={sw}
              strokeDasharray="6 4"
              opacity={0.75}
              pointerEvents="none"
            />
          </>
        )}
        {!timeCycleXs && !cyclicYs && (
          <polyline points={flat} fill="none" stroke="transparent" strokeWidth={14} />
        )}
        {!timeCycleXs && !cyclicYs && (
        <polyline
          points={flat}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        )}
        {hsNeck && (
          <line
            x1={hsNeck[0].x}
            y1={hsNeck[0].y}
            x2={hsNeck[1].x}
            y2={hsNeck[1].y}
            stroke={color}
            strokeWidth={1}
            strokeDasharray="5 4"
            opacity={0.85}
            pointerEvents="none"
          />
        )}
        {labels.slice(0, pts.length).map((lab, i) => (
          <text
            key={`lbl-${i}`}
            x={pts[i].x + 6}
            y={pts[i].y - 6}
            fill="#d1d4dc"
            fontSize="10"
            fontWeight={600}
            pointerEvents="none"
          >
            {lab}
          </text>
        ))}
        {ratioLabs.map((lab, i) => (
          <text
            key={`ratio-${i}`}
            x={lab.x}
            y={lab.y}
            fill="#f0b90b"
            fontSize="9"
            fontWeight={600}
            textAnchor="middle"
            pointerEvents="none"
          >
            {lab.text}
          </text>
        ))}
        {selected &&
          pts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={3.5} fill="#fff" stroke={color} />
          ))}
      </g>
    );
  }
  if (kind === "highlight") {
    const pts = vertices && vertices.length >= 2 ? vertices : [a, b];
    const flat = pts.map((p) => `${p.x},${p.y}`).join(" ");
    const stroke = parseFreehandStroke(text);
    const strokeColor =
      stroke.kind === "brush"
        ? color || "#7c4dff"
        : "rgba(240,185,11,1)";
    const hitW = Math.max(14, stroke.width + 6);
    return (
      <g opacity={opacity} {...hit}>
        <polyline points={flat} fill="none" stroke="transparent" strokeWidth={hitW} />
        <polyline
          points={flat}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke.width}
          strokeOpacity={stroke.opacity}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      </g>
    );
  }
  if (kind === "fibWedge") {
    const wedges = fibWedgeSegments(a, b);
    return (
      <g opacity={opacity} {...hit}>
        {wedges.map(([f0, f1], i) => (
          <line
            key={i}
            x1={f0.x}
            y1={f0.y}
            x2={f1.x}
            y2={f1.y}
            stroke={i === wedges.length - 1 ? "rgba(240,185,11,0.85)" : color}
            strokeWidth={sw}
            strokeOpacity={0.78}
          />
        ))}
        <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
      </g>
    );
  }
  if (kind === "fibSpiral") {
    const spiral = fibSpiralScreenPoints(a, b);
    const flat = spiral.map((p) => `${p.x},${p.y}`).join(" ");
    return (
      <g opacity={opacity} {...hit}>
        <polyline points={flat} fill="none" stroke="transparent" strokeWidth={12} />
        <polyline
          points={flat}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={a.x} cy={a.y} r={3} fill="#7c4dff" pointerEvents="none" />
      </g>
    );
  }
  if (kind === "sineLine") {
    const wave = sineLineScreenPoints(a, b);
    const flat = wave.map((p) => `${p.x},${p.y}`).join(" ");
    return (
      <g opacity={opacity} {...hit}>
        <polyline points={flat} fill="none" stroke="transparent" strokeWidth={12} />
        <polyline
          points={flat}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }
  if (kind === "sector") {
    const d = sectorSvgPath(a, b);
    const r = Math.hypot(b.x - a.x, b.y - a.y);
    return (
      <g opacity={opacity} {...hit}>
        <path d={d} fill="rgba(124,77,255,0.14)" stroke={color} strokeWidth={sw} />
        <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
        {selected && (
          <text x={a.x + r * 0.45} y={a.y - 8} fill="#b2b5be" fontSize={10} pointerEvents="none">
            sector
          </text>
        )}
      </g>
    );
  }
  if (kind === "vpFixed") {
    const x0 = Math.min(a.x, b.x);
    const x1 = Math.max(a.x, b.x);
    const w = Math.max(1, x1 - x0);
    return (
      <g opacity={opacity} {...hit}>
        <rect x={x0} y={0} width={w} height="100%" fill="rgba(124,77,255,0.08)" />
        <line x1={x0} y1={0} x2={x0} y2="100%" stroke={color} strokeWidth={sw} strokeDasharray="4 3" />
        <line x1={x1} y1={0} x2={x1} y2="100%" stroke={color} strokeWidth={sw} strokeDasharray="4 3" />
        {selected && (
          <text x={x0 + w / 2} y={14} textAnchor="middle" fill="#b2b5be" fontSize={10} pointerEvents="none">
            Fixed VP
          </text>
        )}
      </g>
    );
  }
  if (kind === "vpAnchored") {
    return (
      <g opacity={opacity} {...hit}>
        <line x1={a.x} y1={0} x2={a.x} y2="100%" stroke={color} strokeWidth={sw} />
        <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
        {selected && (
          <text x={a.x + 6} y={Math.max(12, a.y - 6)} fill="#b2b5be" fontSize={10} pointerEvents="none">
            Anchored VP
          </text>
        )}
      </g>
    );
  }
  if (kind === "fibSpeedArcs") {
    const arcs = fibSpeedArcsSvgPaths(a, b);
    const rMax = fibCirclesMaxRadius(a, b);
    return (
      <g opacity={opacity} {...hit}>
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke="rgba(124,77,255,0.45)"
          strokeWidth={1}
          strokeDasharray="3 2"
        />
        <circle cx={a.x} cy={a.y} r={3} fill="#7c4dff" pointerEvents="none" />
        <circle cx={b.x} cy={b.y} r={3} fill="rgba(124,77,255,0.75)" pointerEvents="none" />
        {arcs.map((d, i) => {
          const lv = FIB_LEVELS.filter((x) => x > 1e-6)[i] ?? i;
          return (
            <g key={lv}>
              <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
              <path
                d={d}
                fill="none"
                stroke={lv === 1 ? "rgba(240,185,11,0.9)" : "rgba(120,123,134,0.85)"}
                strokeWidth={lv === 0.618 ? 1.25 : 1}
                pointerEvents="none"
              />
            </g>
          );
        })}
        {FIB_LEVELS.filter((lv) => lv > 1e-6).map((lv) => {
          const ang0 = Math.atan2(b.y - a.y, b.x - a.x);
          const r = lv * rMax;
          const labelX = a.x + r * Math.cos(ang0 + Math.PI / 4) + 4;
          const labelY = a.y + r * Math.sin(ang0 + Math.PI / 4) - 2;
          return (
            <text key={`lbl-${lv}`} x={labelX} y={labelY} fill="#b2b5be" fontSize="10" pointerEvents="none">
              {lv.toFixed(3)}
            </text>
          );
        })}
      </g>
    );
  }
  if (kind === "fibSpeed") {
    const fans = fibSpeedFanSegments(a, b);
    return (
      <g opacity={opacity} {...hit}>
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke="rgba(124,77,255,0.35)"
          strokeWidth={1}
          strokeDasharray="4 3"
        />
        {fans.map(([f0, f1], i) => {
          const lv = FIB_LEVELS[i] ?? i;
          const fanStroke = lv === 0.5 || lv === 0.618 ? "rgba(240,185,11,0.8)" : color;
          return (
            <line
              key={lv}
              x1={f0.x}
              y1={f0.y}
              x2={f1.x}
              y2={f1.y}
              stroke={fanStroke}
              strokeWidth={sw}
              strokeOpacity={lv === 0 || lv === 1 ? 0.95 : 0.75}
            />
          );
        })}
        <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
        <circle cx={b.x} cy={b.y} r={3} fill="rgba(124,77,255,0.75)" pointerEvents="none" />
      </g>
    );
  }
  if (kind === "fibTimezone") {
    const ftVar = parseFibTimeVariant(text);
    const xs = fibTimeScreenLineXs(a, b, ftVar);
    return (
      <g opacity={opacity} {...hit}>
        {xs.map((lx, i) => (
          <line
            key={`ftz-hit-${i}`}
            x1={lx}
            y1={0}
            x2={lx}
            y2="100%"
            stroke="transparent"
            strokeWidth={12}
          />
        ))}
        {xs.map((lx, i) => (
          <line
            key={`ftz-v-${i}`}
            x1={lx}
            y1={0}
            x2={lx}
            y2="100%"
            stroke={color}
            strokeWidth={1}
            strokeDasharray="4 4"
            opacity={0.85}
            pointerEvents="none"
          />
        ))}
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={color}
          strokeWidth={sw}
          strokeDasharray="6 4"
          opacity={0.75}
          pointerEvents="none"
        />
        {selected && (
          <>
            <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
            <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
          </>
        )}
      </g>
    );
  }
  if (kind === "fibCircles") {
    const rMax = fibCirclesMaxRadius(a, b);
    return (
      <g opacity={opacity} {...hit}>
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke="rgba(124,77,255,0.45)"
          strokeWidth={1}
          strokeDasharray="3 2"
        />
        <circle cx={a.x} cy={a.y} r={3} fill="#7c4dff" pointerEvents="none" />
        <circle cx={b.x} cy={b.y} r={3} fill="rgba(124,77,255,0.75)" pointerEvents="none" />
        {FIB_LEVELS.filter((lv) => lv > 1e-6).map((lv) => {
          const r = lv * rMax;
          const ringStroke =
            lv === 1 ? "rgba(124,77,255,0.9)" : "rgba(120,123,134,0.85)";
          const labelX = a.x + r + 4;
          const labelY = a.y - 2;
          return (
            <g key={lv}>
              <circle
                cx={a.x}
                cy={a.y}
                r={r}
                fill="none"
                stroke={ringStroke}
                strokeWidth={lv === 0.5 ? 1.25 : 1}
              />
              <circle
                cx={a.x}
                cy={a.y}
                r={r}
                fill="none"
                stroke="transparent"
                strokeWidth={10}
              />
              <text x={labelX} y={labelY} fill="#b2b5be" fontSize="10">
                {lv.toFixed(3)}
              </text>
            </g>
          );
        })}
      </g>
    );
  }
  if (kind === "fib") {
    const x0 = Math.min(a.x, b.x) - 20;
    const x1 = Math.max(a.x, b.x) + 70;
    return (
      <g opacity={opacity} {...hit}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#7c4dff" strokeWidth={1} />
        {FIB_LEVELS.map((lv) => {
          const y = a.y + (b.y - a.y) * lv;
          return (
            <g key={lv}>
              <line x1={x0} y1={y} x2={x1} y2={y} stroke="rgba(120,123,134,0.85)" strokeWidth={1} />
              <text x={x1 + 4} y={y - 2} fill="#b2b5be" fontSize="10">
                {lv.toFixed(3)}
              </text>
            </g>
          );
        })}
      </g>
    );
  }
  if (kind === "fibExt") {
    const pts = vertices && vertices.length >= 3 ? vertices : [a, b, b];
    const [ta, tb, tc] = pts;
    const legY = tb.y - ta.y;
    const x0 = Math.min(ta.x, tb.x, tc.x) - 20;
    const x1 = Math.max(ta.x, tb.x, tc.x) + 70;
    return (
      <g opacity={opacity} {...hit}>
        <line x1={ta.x} y1={ta.y} x2={tb.x} y2={tb.y} stroke="#7c4dff" strokeWidth={1} />
        <line x1={tb.x} y1={tb.y} x2={tc.x} y2={tc.y} stroke="rgba(124,77,255,0.55)" strokeWidth={1} strokeDasharray="3 2" />
        <circle cx={tc.x} cy={tc.y} r={3} fill="#7c4dff" />
        {FIB_EXTENSION_LEVELS.map((lv) => {
          const y = tc.y + legY * lv;
          return (
            <g key={lv}>
              <line x1={x0} y1={y} x2={x1} y2={y} stroke="rgba(120,123,134,0.85)" strokeWidth={1} />
              <text x={x1 + 4} y={y - 2} fill="#b2b5be" fontSize="10">
                {lv.toFixed(3)}
              </text>
            </g>
          );
        })}
      </g>
    );
  }
  if (kind === "parallel") {
    const chVar = parseChannelVariant(text);
    const pts = vertices && vertices.length >= 2 ? vertices : [a, b, b];
    if (chVar === "regres") {
      const [r0, r1] = segmentAt(a, b, true);
      return (
        <g opacity={opacity} {...hit}>
          <line x1={r0.x} y1={r0.y} x2={r1.x} y2={r1.y} stroke="transparent" strokeWidth={14} />
          <line x1={r0.x} y1={r0.y} x2={r1.x} y2={r1.y} stroke={color} strokeWidth={sw} />
          <text x={r1.x + 6} y={r1.y - 4} fill="#b2b5be" fontSize="10">
            Reg
          </text>
        </g>
      );
    }
    if (chVar === "disjoint" && pts.length >= 4) {
      const rails = disjointChannelRails(pts);
      if (rails) {
        const [r0, r1] = rails;
        return (
          <g opacity={opacity} {...hit}>
            <line x1={r0[0].x} y1={r0[0].y} x2={r0[1].x} y2={r0[1].y} stroke="transparent" strokeWidth={12} />
            <line x1={r1[0].x} y1={r1[0].y} x2={r1[1].x} y2={r1[1].y} stroke="transparent" strokeWidth={12} />
            <line x1={r0[0].x} y1={r0[0].y} x2={r0[1].x} y2={r0[1].y} stroke={color} strokeWidth={sw} />
            <line x1={r1[0].x} y1={r1[0].y} x2={r1[1].x} y2={r1[1].y} stroke={color} strokeWidth={sw} />
          </g>
        );
      }
    }
    const [sa, sb, sc] = pts.length >= 3 ? pts : [pts[0], pts[1], pts[1]];
    const flatRails = chVar === "flatTop" ? flatTopChannelRails(sa, sb, sc) : null;
    const off = parallelChannelOffset(sa, sb, sc);
    const railA = flatRails ? flatRails[0] : ([sa, sb] as [ScreenPoint, ScreenPoint]);
    const railB = flatRails
      ? flatRails[1]
      : ([{ x: sa.x + off.x, y: sa.y + off.y }, { x: sb.x + off.x, y: sb.y + off.y }] as [
          ScreenPoint,
          ScreenPoint,
        ]);
    const channelPoly = `${railA[0].x},${railA[0].y} ${railA[1].x},${railA[1].y} ${railB[1].x},${railB[1].y} ${railB[0].x},${railB[0].y}`;
    return (
      <g opacity={opacity} {...hit}>
        <polygon points={channelPoly} fill="rgba(124,77,255,0.08)" stroke="none" />
        <line x1={railA[0].x} y1={railA[0].y} x2={railA[1].x} y2={railA[1].y} stroke="transparent" strokeWidth={12} />
        <line x1={railB[0].x} y1={railB[0].y} x2={railB[1].x} y2={railB[1].y} stroke="transparent" strokeWidth={12} />
        <line x1={railA[0].x} y1={railA[0].y} x2={railA[1].x} y2={railA[1].y} stroke={color} strokeWidth={sw} />
        <line x1={railB[0].x} y1={railB[0].y} x2={railB[1].x} y2={railB[1].y} stroke={color} strokeWidth={sw} />
        {vertices && vertices.length >= 3 && chVar !== "disjoint" && (
          <circle cx={sc.x} cy={sc.y} r={3} fill={color} pointerEvents="none" />
        )}
      </g>
    );
  }
  if (kind === "fibChannel") {
    const pts = vertices && vertices.length >= 3 ? vertices : [a, b, b];
    const [sa, sb, sc] = pts;
    const off = parallelChannelOffset(sa, sb, sc);
    return (
      <g opacity={opacity} {...hit}>
        <line x1={sa.x} y1={sa.y} x2={sb.x} y2={sb.y} stroke="rgba(124,77,255,0.45)" strokeWidth={1} />
        {vertices && vertices.length >= 3 && (
          <circle cx={sc.x} cy={sc.y} r={3} fill="#7c4dff" pointerEvents="none" />
        )}
        {FIB_LEVELS.map((lv) => {
          const la = fibChannelRailPoint(sa, sb, off, lv, "a");
          const lb = fibChannelRailPoint(sa, sb, off, lv, "b");
          const [r0, r1] = segmentAt(la, lb, true);
          const railStroke = lv === 0 || lv === 1 ? "rgba(124,77,255,0.85)" : "rgba(120,123,134,0.85)";
          const labelX = Math.max(la.x, lb.x) + 8;
          const labelY = (la.y + lb.y) / 2 - 2;
          return (
            <g key={lv}>
              <line x1={r0.x} y1={r0.y} x2={r1.x} y2={r1.y} stroke={railStroke} strokeWidth={lv === 0.5 ? 1.25 : 1} />
              <line x1={la.x} y1={la.y} x2={lb.x} y2={lb.y} stroke="transparent" strokeWidth={10} />
              <text x={labelX} y={labelY} fill="#b2b5be" fontSize="10">
                {lv.toFixed(3)}
              </text>
            </g>
          );
        })}
      </g>
    );
  }
  if (kind === "pitchfork") {
    const pts = vertices && vertices.length >= 3 ? vertices : [a, b, b];
    const [p0, p1, p2] = pts;
    const pfVar = parsePitchforkVariant(text);
    const tines = pitchforkTineSegments(p0, p1, p2, pfVar);
    return (
      <g opacity={opacity} {...hit}>
        <line
          x1={tines.median[0].x}
          y1={tines.median[0].y}
          x2={tines.median[1].x}
          y2={tines.median[1].y}
          stroke="rgba(240,185,11,0.75)"
          strokeWidth={sw}
        />
        <line
          x1={tines.upper[0].x}
          y1={tines.upper[0].y}
          x2={tines.upper[1].x}
          y2={tines.upper[1].y}
          stroke={color}
          strokeWidth={sw}
        />
        <line
          x1={tines.lower[0].x}
          y1={tines.lower[0].y}
          x2={tines.lower[1].x}
          y2={tines.lower[1].y}
          stroke={color}
          strokeWidth={sw}
        />
        <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="rgba(124,77,255,0.35)" strokeWidth={1} strokeDasharray="4 3" />
        {vertices && vertices.length >= 3 && (
          <>
            <circle cx={p0.x} cy={p0.y} r={3} fill={color} pointerEvents="none" />
            <circle cx={p1.x} cy={p1.y} r={3} fill={color} pointerEvents="none" />
            <circle cx={p2.x} cy={p2.y} r={3} fill="#f0b90b" pointerEvents="none" />
          </>
        )}
      </g>
    );
  }
  if (kind === "pitchfan") {
    const pts = vertices && vertices.length >= 3 ? vertices : [a, b, b];
    const [p0, p1, p2] = pts;
    const fans = pitchfanFanSegments(p0, p1, p2);
    return (
      <g opacity={opacity} {...hit}>
        <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="rgba(124,77,255,0.35)" strokeWidth={1} strokeDasharray="4 3" />
        {fans.map(([f0, f1], i) => {
          const lv = FIB_LEVELS[i] ?? i;
          const fanStroke =
            lv === 0.5 || lv === 0.618 ? "rgba(240,185,11,0.8)" : color;
          return (
            <line
              key={lv}
              x1={f0.x}
              y1={f0.y}
              x2={f1.x}
              y2={f1.y}
              stroke={fanStroke}
              strokeWidth={sw}
              strokeOpacity={lv === 0 || lv === 1 ? 0.95 : 0.75}
            />
          );
        })}
        {vertices && vertices.length >= 3 && (
          <>
            <circle cx={p0.x} cy={p0.y} r={3} fill={color} pointerEvents="none" />
            <circle cx={p1.x} cy={p1.y} r={3} fill={color} pointerEvents="none" />
            <circle cx={p2.x} cy={p2.y} r={3} fill="#f0b90b" pointerEvents="none" />
          </>
        )}
      </g>
    );
  }
  if (kind === "gannFan") {
    const fans = gannFanSegments(a, b);
    return (
      <g opacity={opacity} {...hit}>
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke="rgba(124,77,255,0.35)"
          strokeWidth={1}
          strokeDasharray="4 3"
        />
        {fans.map(([f0, f1], i) => (
          <line
            key={i}
            x1={f0.x}
            y1={f0.y}
            x2={f1.x}
            y2={f1.y}
            stroke={i === 4 ? "rgba(240,185,11,0.9)" : color}
            strokeWidth={sw}
            strokeOpacity={i === 4 ? 0.95 : 0.7}
          />
        ))}
        <circle cx={a.x} cy={a.y} r={3} fill={color} pointerEvents="none" />
      </g>
    );
  }
  if (kind === "gannBox" || kind === "gannSquare") {
    const lines = gannBoxGridLines(a, b, 4, kind === "gannSquare");
    const x0 = Math.min(a.x, b.x);
    const x1 = Math.max(a.x, b.x);
    const y0 = Math.min(a.y, b.y);
    const side = kind === "gannSquare" ? Math.max(x1 - x0, Math.abs(b.y - a.y)) : Math.abs(b.y - a.y);
    const y1 = kind === "gannSquare" ? y0 + side : Math.max(a.y, b.y);
    return (
      <g opacity={opacity} {...hit}>
        <rect
          x={x0}
          y={y0}
          width={Math.max(1, kind === "gannSquare" ? side : x1 - x0)}
          height={Math.max(1, y1 - y0)}
          fill="rgba(124,77,255,0.06)"
          stroke={color}
          strokeWidth={sw}
        />
        {lines.map(([p0, p1], i) => (
          <line
            key={i}
            x1={p0.x}
            y1={p0.y}
            x2={p1.x}
            y2={p1.y}
            stroke={color}
            strokeWidth={1}
            strokeOpacity={0.35}
          />
        ))}
      </g>
    );
  }
  if (kind === "text") {
    return (
      <AnnotationTextDrawing anchor={a} color={color} text={text} opacity={opacity} hit={hit} />
    );
  }
  if (kind === "callout") {
    const label = text ?? "Callout";
    const w = Math.min(280, Math.max(56, label.length * 7.2 + 16));
    const bx = b.x;
    const by = b.y;
    const stemEnd = { x: bx, y: by - 6 };
    return (
      <g opacity={opacity} {...hit}>
        <line
          x1={a.x}
          y1={a.y}
          x2={stemEnd.x}
          y2={stemEnd.y}
          stroke="transparent"
          strokeWidth={12}
        />
        <line x1={a.x} y1={a.y} x2={stemEnd.x} y2={stemEnd.y} stroke={color} strokeWidth={sw} />
        <circle cx={a.x} cy={a.y} r={3} fill={color} />
        <rect
          x={bx - 2}
          y={by - 16}
          width={w}
          height={22}
          rx={4}
          fill="rgba(19,23,34,0.94)"
          stroke={color}
          strokeWidth={1}
        />
        <text x={bx + 6} y={by - 1} fill={color} fontSize={12} fontWeight={600}>
          {label}
        </text>
        {selected && (
          <>
            <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
            <circle cx={bx} cy={by} r={3.5} fill="#fff" stroke={color} />
          </>
        )}
      </g>
    );
  }
  if (kind === "info") {
    return (
      <InfoLineNode
        a={a}
        b={b}
        chartA={chartA}
        chartB={chartB}
        bars={bars}
        color={color}
        sw={sw}
        opacity={opacity}
        selected={selected}
        hit={hit}
      />
    );
  }
  if (kind === "trendAngle") {
    const deg = trendAngleDegrees(a, b);
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const label = `${deg}°`;
    const labelW = Math.max(40, label.length * 7 + 14);
    return (
      <g opacity={opacity} {...hit}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} />
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={sw} />
        <g pointerEvents="none">
          <rect
            x={midX - labelW / 2}
            y={midY - 22}
            width={labelW}
            height={18}
            rx={4}
            fill="rgba(19,23,34,0.94)"
            stroke={color}
            strokeWidth={1}
          />
          <text
            x={midX}
            y={midY - 9}
            textAnchor="middle"
            fill="#f0b90b"
            fontSize={11}
            fontWeight={700}
          >
            {label}
          </text>
        </g>
        {selected && (
          <>
            <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
            <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
          </>
        )}
      </g>
    );
  }
  if (kind === "measure") {
    return (
      <MeasureRangeNode
        a={a}
        b={b}
        chartA={chartA}
        chartB={chartB}
        bars={bars}
        opacity={opacity}
        selected={selected}
        hit={hit}
      />
    );
  }
  if (kind === "long" || kind === "short") {
    const x = Math.min(a.x, b.x);
    const w = Math.max(40, Math.abs(b.x - a.x));
    const entry = a.y;
    const risk = b.y;
    const meta = parsePositionMeta(text);
    const reward = positionRewardScreenY(entry, risk, meta.r);
    const tag = meta.tag ?? (kind === "long" ? "Long" : "Short");
    const rLab = positionRLabel(meta.r);
    return (
      <g opacity={opacity} {...hit}>
        <rect
          x={x}
          y={Math.min(entry, reward)}
          width={w}
          height={Math.abs(reward - entry) || 1}
          fill={kind === "long" ? "rgba(8,153,129,0.25)" : "rgba(242,54,69,0.25)"}
          stroke={kind === "long" ? "#089981" : "#f23645"}
        />
        <rect
          x={x}
          y={Math.min(entry, risk)}
          width={w}
          height={Math.abs(risk - entry) || 1}
          fill={kind === "long" ? "rgba(242,54,69,0.25)" : "rgba(8,153,129,0.25)"}
          stroke={kind === "long" ? "#f23645" : "#089981"}
        />
        <line x1={x} y1={entry} x2={x + w} y2={entry} stroke="#fff" strokeWidth={1} />
        <text
          x={x + 4}
          y={Math.min(entry, reward, risk) - 4}
          fill="#d1d4dc"
          fontSize={10}
          pointerEvents="none"
        >
          {tag} · {rLab}
        </text>
      </g>
    );
  }
  if (kind === "ray") {
    const [, end] = segmentAt(a, b, false);
    return (
      <g opacity={opacity} {...hit}>
        <line
          x1={a.x}
          y1={a.y}
          x2={end.x}
          y2={end.y}
          stroke="transparent"
          strokeWidth={12}
        />
        <line
          x1={a.x}
          y1={a.y}
          x2={end.x}
          y2={end.y}
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={strokeDash(lineStyle)}
        />
        <circle cx={a.x} cy={a.y} r={3} fill={color} />
      </g>
    );
  }
  if (kind === "extended") {
    const [p0, p1] = segmentAt(a, b, true);
    const ghost = isGhostFeedDrawing(text);
    const dash = ghost ? "6 4" : strokeDash(lineStyle);
    const strokeOp = ghost ? 0.45 : 1;
    return (
      <g opacity={opacity} {...hit}>
        <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="transparent" strokeWidth={12} />
        <line
          x1={p0.x}
          y1={p0.y}
          x2={p1.x}
          y2={p1.y}
          stroke={ghost ? "#b2b5be" : color}
          strokeWidth={sw}
          strokeDasharray={dash}
          strokeOpacity={strokeOp}
        />
        {ghost && (
          <>
            {[0.25, 0.5, 0.75].map((t) => (
              <rect
                key={t}
                x={p0.x + (p1.x - p0.x) * t - 3}
                y={p0.y + (p1.y - p0.y) * t - 8}
                width={6}
                height={16}
                fill="rgba(178,181,190,0.2)"
                stroke="rgba(178,181,190,0.35)"
                strokeWidth={1}
                pointerEvents="none"
              />
            ))}
          </>
        )}
        {text === "Projection" && (
          <text
            x={(p0.x + p1.x) / 2}
            y={(p0.y + p1.y) / 2 - 6}
            textAnchor="middle"
            fill="#b2b5be"
            fontSize={10}
            pointerEvents="none"
          >
            Projection
          </text>
        )}
        {selected && (
          <>
            <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
            <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
          </>
        )}
      </g>
    );
  }
  if (kind === "arrow") {
    if (text === "up" || text === "down" || text === "marker" || text === "flag") {
      const s = 12;
      if (text === "flag") {
        const poleTop = a.y - s * 1.6;
        return (
          <g opacity={opacity} {...hit}>
            <line x1={a.x} y1={a.y} x2={a.x} y2={poleTop} stroke={color} strokeWidth={sw} />
            <path
              d={`M ${a.x} ${poleTop} L ${a.x + s * 1.2} ${poleTop + s * 0.55} L ${a.x} ${poleTop + s * 0.95} Z`}
              fill={color}
            />
          </g>
        );
      }
      if (text === "up") {
        return (
          <g opacity={opacity} {...hit}>
            <path
              d={`M ${a.x} ${a.y - s} L ${a.x - s * 0.55} ${a.y + s * 0.35} L ${a.x + s * 0.55} ${a.y + s * 0.35} Z`}
              fill={color}
            />
          </g>
        );
      }
      if (text === "down") {
        return (
          <g opacity={opacity} {...hit}>
            <path
              d={`M ${a.x} ${a.y + s} L ${a.x - s * 0.55} ${a.y - s * 0.35} L ${a.x + s * 0.55} ${a.y - s * 0.35} Z`}
              fill={color}
            />
          </g>
        );
      }
      return (
        <g opacity={opacity} {...hit}>
          <line
            x1={a.x - s}
            y1={a.y}
            x2={a.x + s * 0.35}
            y2={a.y}
            stroke={color}
            strokeWidth={sw}
          />
          <path
            d={`M ${a.x + s} ${a.y} L ${a.x + s * 0.25} ${a.y - s * 0.42} L ${a.x + s * 0.25} ${a.y + s * 0.42} Z`}
            fill={color}
          />
        </g>
      );
    }
    return (
      <g opacity={opacity} {...hit}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} />
        <defs>
          <marker id={`arr-${a.x}-${a.y}`} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill={color} />
          </marker>
        </defs>
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={color}
          strokeWidth={sw}
          markerEnd={`url(#arr-${a.x}-${a.y})`}
        />
        {selected && (
          <>
            <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
            <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
          </>
        )}
      </g>
    );
  }
  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={sw} />
      {selected && (
        <>
          <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
          <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
        </>
      )}
    </g>
  );
}

function InfoLineNode({
  a,
  b,
  chartA,
  chartB,
  bars,
  color,
  sw,
  opacity,
  selected,
  hit,
}: {
  a: ScreenPoint;
  b: ScreenPoint;
  chartA?: ChartPoint;
  chartB?: ChartPoint;
  bars?: { time: ChartPoint["time"] }[];
  color: string;
  sw: number;
  opacity: number;
  selected: boolean;
  hit: { onPointerDown: (e: React.PointerEvent) => void };
}) {
  const stats =
    chartA && chartB && bars ? measureRangeStats(chartA, chartB, bars) : null;
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  const summary = stats
    ? `${stats.priceLine} (${stats.pctLine}) · ${stats.timeLine}`
    : null;
  const chipW = summary ? Math.min(320, Math.max(120, summary.length * 5.8 + 16)) : 0;

  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={sw} />
      {summary && (
        <g pointerEvents="none">
          <rect
            x={midX - chipW / 2}
            y={midY - 24}
            width={chipW}
            height={20}
            rx={4}
            fill="rgba(19,23,34,0.94)"
            stroke="#7c4dff"
            strokeWidth={1}
          />
          <text x={midX} y={midY - 10} textAnchor="middle" fill="#d1d4dc" fontSize={10}>
            {summary}
          </text>
        </g>
      )}
      {selected && (
        <>
          <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={color} />
          <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={color} />
        </>
      )}
    </g>
  );
}

function MeasureRangeNode({
  a,
  b,
  chartA,
  chartB,
  bars,
  opacity,
  selected,
  hit,
}: {
  a: ScreenPoint;
  b: ScreenPoint;
  chartA?: ChartPoint;
  chartB?: ChartPoint;
  bars?: { time: ChartPoint["time"] }[];
  opacity: number;
  selected: boolean;
  hit: { onPointerDown: (e: React.PointerEvent) => void };
}) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const w = Math.max(2, Math.abs(b.x - a.x));
  const h = Math.max(2, Math.abs(b.y - a.y));
  const stroke = "#f0b90b";
  const stats =
    chartA && chartB && bars ? measureRangeStats(chartA, chartB, bars) : null;
  const midY = y + h / 2;
  const labelPad = 6;
  const priceW = stats ? Math.max(72, stats.priceLine.length * 6.5 + 16) : 0;
  const timeW = stats ? Math.max(96, stats.timeLine.length * 6 + 16) : 0;

  return (
    <g opacity={opacity} {...hit}>
      <rect x={x} y={y} width={w} height={h} fill="transparent" stroke="transparent" strokeWidth={14} />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="rgba(240,185,11,0.14)"
        stroke={stroke}
        strokeWidth={1}
        pointerEvents="none"
      />
      <line x1={x} y1={a.y} x2={x + w} y2={a.y} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      <line x1={x} y1={b.y} x2={x + w} y2={b.y} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      <line x1={a.x} y1={y} x2={a.x} y2={y + h} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      <line x1={b.x} y1={y} x2={b.x} y2={y + h} stroke={stroke} strokeWidth={1} strokeDasharray="3 2" />
      {stats && (
        <>
          <g pointerEvents="none">
            <rect
              x={x + w + labelPad}
              y={midY - 22}
              width={priceW}
              height={36}
              rx={4}
              fill="rgba(19,23,34,0.94)"
              stroke={stroke}
              strokeWidth={1}
            />
            <text x={x + w + labelPad + priceW / 2} y={midY - 7} textAnchor="middle" fill="#f0b90b" fontSize={11} fontWeight={700}>
              {stats.priceLine}
            </text>
            <text x={x + w + labelPad + priceW / 2} y={midY + 8} textAnchor="middle" fill="#d1d4dc" fontSize={10}>
              {stats.pctLine}
            </text>
          </g>
          <g pointerEvents="none">
            <rect
              x={x + w / 2 - timeW / 2}
              y={y + h + labelPad}
              width={timeW}
              height={20}
              rx={4}
              fill="rgba(19,23,34,0.94)"
              stroke={stroke}
              strokeWidth={1}
            />
            <text
              x={x + w / 2}
              y={y + h + labelPad + 14}
              textAnchor="middle"
              fill="#d1d4dc"
              fontSize={10}
            >
              {stats.timeLine}
            </text>
          </g>
        </>
      )}
      {selected && (
        <>
          <circle cx={a.x} cy={a.y} r={3.5} fill="#fff" stroke={stroke} />
          <circle cx={b.x} cy={b.y} r={3.5} fill="#fff" stroke={stroke} />
        </>
      )}
    </g>
  );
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
  if (tool === "parallel" || tool === "disjoint" || tool === "flatTop" || tool === "regres")
    return "parallel";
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




