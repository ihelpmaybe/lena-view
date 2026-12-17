import {
  parsePositionMeta,
  positionRewardScreenY,
  positionRLabel,
} from "../lib/positionTools";
import type { DrawingRenderBase } from "./drawingLayerShared";

export function VpFixedNode({ a, b, color, sw, opacity, selected, hit }: DrawingRenderBase) {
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

export function VpAnchoredNode({ a, color, sw, opacity, selected, hit }: DrawingRenderBase) {
  return (
    <g opacity={opacity} {...hit}>
      <line x1={a.x} y1={0} x2={a.x} y2="100%" stroke="transparent" strokeWidth={12} />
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

export function CalloutNode({
  a,
  b,
  color,
  sw,
  opacity,
  selected,
  text,
  hit,
}: DrawingRenderBase & { text?: string }) {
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

export function PositionBoxNode({
  kind,
  a,
  b,
  opacity,
  text,
  hit,
}: DrawingRenderBase & { kind: "long" | "short"; text?: string }) {
  const x = Math.min(a.x, b.x);
  const w = Math.max(40, Math.abs(b.x - a.x));
  const entry = a.y;
  const risk = b.y;
  const meta = parsePositionMeta(text);
  const rawReward = positionRewardScreenY(entry, risk, meta.r);
  const reward = Number.isFinite(rawReward) ? rawReward : entry;
  const tag = meta.tag ?? (kind === "long" ? "Long" : "Short");
  const rLab = positionRLabel(meta.r);
  return (
    <g opacity={opacity} {...hit}>
      <rect
        x={x}
        y={Math.min(entry, reward)}
        width={w}
        height={Math.max(1, Math.abs(reward - entry))}
        fill={kind === "long" ? "rgba(8,153,129,0.25)" : "rgba(242,54,69,0.25)"}
        stroke={kind === "long" ? "#089981" : "#f23645"}
      />
      <rect
        x={x}
        y={Math.min(entry, risk)}
        width={w}
        height={Math.max(1, Math.abs(risk - entry))}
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
