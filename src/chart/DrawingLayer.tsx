import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { FIB_LEVELS, type Drawing, type ScreenPoint } from "./types";
import { chartToScreen } from "./coords";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;

type Props = {
  chart: IChartApi | null;
  series: AnySeries | null;
  bars: { time: UTCTimestamp }[];
  drawings: Drawing[];
  draft: { a: ScreenPoint; b: ScreenPoint; kind: Drawing["kind"]; color: string; text?: string } | null;
  selectedId: string | null;
  /** True while a draw/zoom tool is active — overlay must not steal chart clicks. */
  placing: boolean;
  version: number;
  onSelect: (id: string) => void;
  onContextMenu: (e: React.MouseEvent) => void;
};

export function DrawingLayer({
  chart,
  series,
  bars,
  drawings,
  draft,
  selectedId,
  placing,
  version,
  onSelect,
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
          const a = chartToScreen(chart, series, d.a, bars);
          const b = chartToScreen(chart, series, d.b, bars);
          if (!a || !b) return null;
          return (
            <DrawingNode
              key={d.id}
              kind={d.kind}
              a={a}
              b={b}
              color={d.color}
              text={d.text}
              selected={selectedId === d.id}
              onSelect={() => onSelect(d.id)}
            />
          );
        })}
      {draft && (
        <g className="ghost">
          <DrawingNode
            kind={draft.kind}
            a={draft.a}
            b={draft.b}
            color={draft.color}
            text={draft.text}
            selected={false}
            ghost
          />
        </g>
      )}
    </svg>
  );
}

function DrawingNode({
  kind,
  a,
  b,
  color,
  text,
  selected,
  ghost,
  onSelect,
}: {
  kind: Drawing["kind"];
  a: ScreenPoint;
  b: ScreenPoint;
  color: string;
  text?: string;
  selected: boolean;
  ghost?: boolean;
  onSelect?: () => void;
}) {
  const sw = selected ? 2 : 1.25;
  const opacity = ghost ? 0.8 : 1;
  const hit = {
    onPointerDown: (e: React.PointerEvent) => {
      if (ghost || !onSelect) return;
      e.stopPropagation();
      onSelect();
    },
  };

  if (kind === "horz") {
    return (
      <line
        x1={0}
        y1={a.y}
        x2="100%"
        y2={a.y}
        stroke={color}
        strokeWidth={sw}
        opacity={opacity}
        {...hit}
      />
    );
  }
  if (kind === "vert" || kind === "tweet") {
    return (
      <g opacity={opacity} {...hit}>
        <line
          x1={a.x}
          y1={0}
          x2={a.x}
          y2="100%"
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={kind === "tweet" ? "4 3" : undefined}
        />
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
    return (
      <rect
        x={Math.min(a.x, b.x)}
        y={Math.min(a.y, b.y)}
        width={Math.abs(b.x - a.x)}
        height={Math.abs(b.y - a.y)}
        fill="rgba(124,77,255,0.1)"
        stroke={color}
        strokeWidth={sw}
        opacity={opacity}
        {...hit}
      />
    );
  }
  if (kind === "ellipse") {
    return (
      <ellipse
        cx={(a.x + b.x) / 2}
        cy={(a.y + b.y) / 2}
        rx={Math.abs(b.x - a.x) / 2}
        ry={Math.abs(b.y - a.y) / 2}
        fill="rgba(124,77,255,0.1)"
        stroke={color}
        strokeWidth={sw}
        opacity={opacity}
        {...hit}
      />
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
  if (kind === "parallel") {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const nx = -dy * 0.25;
    const ny = dx * 0.25;
    return (
      <g opacity={opacity} {...hit}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={sw} />
        <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke={color} strokeWidth={sw} />
        <line
          x1={a.x - nx}
          y1={a.y - ny}
          x2={b.x - nx}
          y2={b.y - ny}
          stroke={color}
          strokeWidth={1}
          strokeDasharray="4 3"
        />
      </g>
    );
  }
  if (kind === "text") {
    const label = text ?? "Text";
    const w = Math.min(280, Math.max(48, label.length * 7.2 + 16));
    return (
      <g opacity={opacity} {...hit}>
        <rect
          x={a.x - 2}
          y={a.y - 16}
          width={w}
          height={22}
          rx={4}
          fill="rgba(19,23,34,0.92)"
          stroke={color}
          strokeWidth={1}
        />
        <text x={a.x + 6} y={a.y - 1} fill={color} fontSize={12} fontWeight={600}>
          {label}
        </text>
      </g>
    );
  }
  if (kind === "measure") {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dist = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
    return (
      <g opacity={opacity} {...hit}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#f0b90b" strokeWidth={1} strokeDasharray="4 3" />
        <rect x={mx - 36} y={my - 12} width={72} height={24} rx={4} fill="#f0b90b" />
        <text x={mx} y={my + 1} textAnchor="middle" fill="#000" fontSize="10" fontWeight="700">
          {dist}px
        </text>
      </g>
    );
  }
  if (kind === "long" || kind === "short") {
    const x = Math.min(a.x, b.x);
    const w = Math.max(40, Math.abs(b.x - a.x));
    const entry = a.y;
    const risk = b.y;
    const reward = entry - (risk - entry);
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
      </g>
    );
  }
  if (kind === "ray") {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return (
      <line
        x1={a.x}
        y1={a.y}
        x2={a.x + (dx / len) * 5000}
        y2={a.y + (dy / len) * 5000}
        stroke={color}
        strokeWidth={sw}
        opacity={opacity}
        {...hit}
      />
    );
  }
  if (kind === "arrow") {
    return (
      <g opacity={opacity} {...hit}>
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

export function toolToKind(tool: string): Drawing["kind"] {
  if (tool === "horz" || tool === "horzRay") return "horz";
  if (tool === "vert") return "vert";
  if (tool === "ellipse") return "ellipse";
  if (tool === "triangle") return "triangle";
  if (tool === "rect" || tool === "rotatedRect") return "rect";
  if (tool.startsWith("fib")) return "fib";
  if (tool === "parallel" || tool === "disjoint" || tool === "regres") return "parallel";
  if (tool === "measure") return "measure";
  if (tool === "longPosition") return "long";
  if (tool === "shortPosition") return "short";
  if (
    tool === "text" ||
    tool === "note" ||
    tool === "anchoredText" ||
    tool === "callout" ||
    tool === "priceNote" ||
    tool === "signpost" ||
    tool === "emoji" ||
    tool === "sticker" ||
    tool === "icon"
  )
    return "text";
  if (tool === "ray" || tool === "extended") return "ray";
  if (tool.startsWith("arrow") || tool === "flag") return "arrow";
  if (tool === "tweetPin") return "tweet";
  return "trend";
}
