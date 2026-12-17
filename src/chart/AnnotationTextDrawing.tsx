import {
  annotationBubbleWidth,
  annotationDisplayLabel,
  annotationVariant,
} from "../lib/annotationTools";
import { LOCAL_ICON_KEYS, LOCAL_ICON_PATHS, type LocalIconKey } from "../lib/annotationGlyphs";

type Props = {
  anchor: { x: number; y: number };
  color: string;
  text?: string;
  opacity: number;
  hit: Record<string, unknown>;
};

/** One-click text annotations — variant-specific chrome. */
export function AnnotationTextDrawing({ anchor, color, text, opacity, hit }: Props) {
  if (!Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) return null;
  const safeOpacity = Number.isFinite(opacity) ? opacity : 1;
  const label = annotationDisplayLabel(text);
  const variant = annotationVariant(text, color);
  const rawW = annotationBubbleWidth(label);
  const w = Math.max(24, Number.isFinite(rawW) ? rawW : 48);
  const x = anchor.x;
  const y = anchor.y;

  if (variant === "signpost") {
    const poleH = 36;
    const flagH = 22;
    return (
      <g opacity={safeOpacity} {...hit}>
        <line
          x1={x}
          y1={y}
          x2={x}
          y2={y - poleH}
          stroke="transparent"
          strokeWidth={14}
        />
        <line x1={x} y1={y} x2={x} y2={y - poleH} stroke={color} strokeWidth={2} />
        <polygon
          points={`${x},${y - poleH - flagH} ${x + w},${y - poleH - flagH + 6} ${x},${y - poleH}`}
          fill="rgba(124,77,255,0.22)"
          stroke={color}
          strokeWidth={1}
        />
        <text x={x + 6} y={y - poleH - flagH + 16} fill={color} fontSize={11} fontWeight={600}>
          {label.slice(0, 28)}
        </text>
        <circle cx={x} cy={y} r={3} fill={color} />
      </g>
    );
  }

  if (variant === "anchoredText") {
    const lineLen = 22;
    return (
      <g opacity={safeOpacity} {...hit}>
        <line x1={x} y1={y} x2={x} y2={y + lineLen} stroke="transparent" strokeWidth={12} />
        <line x1={x} y1={y} x2={x} y2={y + lineLen} stroke={color} strokeWidth={1} strokeDasharray="3 2" />
        <circle cx={x} cy={y + lineLen} r={2.5} fill={color} />
        <text
          x={x + 4}
          y={y - 4}
          fill={color}
          fontSize={12}
          fontWeight={500}
          fontStyle="italic"
        >
          {label}
        </text>
      </g>
    );
  }

  if (variant === "icon") {
    const iconKey = LOCAL_ICON_KEYS.includes(label as LocalIconKey)
      ? (label as LocalIconKey)
      : "star";
    const d = LOCAL_ICON_PATHS[iconKey];
    return (
      <g opacity={safeOpacity} {...hit} transform={`translate(${x - 12}, ${y - 12})`}>
        <rect x={0} y={0} width={24} height={24} fill="transparent" />
        <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      </g>
    );
  }

  if (variant === "emoji" || variant === "sticker") {
    const sticker = variant === "sticker";
    return (
      <g opacity={safeOpacity} {...hit}>
        {sticker && (
          <circle
            cx={x}
            cy={y - 4}
            r={14}
            fill="rgba(19,23,34,0.55)"
            stroke="rgba(255,255,255,0.12)"
          />
        )}
        <text
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={sticker ? 22 : 20}
        >
          {label}
        </text>
      </g>
    );
  }

  if (variant === "priceNote") {
    const tagW = Math.max(24, Math.min(120, w));
    return (
      <g opacity={safeOpacity} {...hit}>
        <rect
          x={x - 2}
          y={y - 17}
          width={tagW}
          height={22}
          rx={3}
          fill="rgba(19,23,34,0.96)"
          stroke="#089981"
          strokeWidth={1}
        />
        <text x={x + 4} y={y - 3} fill="#089981" fontSize={11} fontWeight={700} fontFamily="var(--lena-mono, monospace)">
          {label}
        </text>
      </g>
    );
  }

  const isNote = variant === "note" || color === "#f0b90b";
  return (
    <g opacity={safeOpacity} {...hit}>
      <rect
        x={x - 2}
        y={y - 16}
        width={w}
        height={22}
        rx={4}
        fill={isNote ? "rgba(240,185,11,0.94)" : "rgba(19,23,34,0.92)"}
        stroke={isNote ? "#c9970c" : color}
        strokeWidth={1}
      />
      <text
        x={x + 6}
        y={y - 1}
        fill={isNote ? "#131722" : color}
        fontSize={12}
        fontWeight={600}
      >
        {label}
      </text>
    </g>
  );
}
