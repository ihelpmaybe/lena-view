import type { Bar } from "../data/ohlc";

export type CrossSource = "close" | "open" | "high" | "low" | "hl2" | "hlc3";
export type CrossDirection = "above" | "below" | "either";
export type CrossTarget = "price" | "previous_close" | "previous_high" | "previous_low";

export type PriceCrossCondition = {
  source: CrossSource;
  direction: CrossDirection;
  target: CrossTarget;
  level: number;
};

export type PriceCrossGroupRule = {
  type: "price_cross_group";
  match: "all" | "any";
  conditions: PriceCrossCondition[];
};

export const CROSS_SOURCES: { id: CrossSource; label: string }[] = [
  { id: "close", label: "Close" },
  { id: "open", label: "Open" },
  { id: "high", label: "High" },
  { id: "low", label: "Low" },
  { id: "hl2", label: "HL2" },
  { id: "hlc3", label: "HLC3" },
];

export const MAX_PRICE_CONDITIONS = 5;

export function sanitizePriceCrossGroup(raw: unknown): PriceCrossGroupRule | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  if (r.type !== "price_cross_group" || (r.match !== "all" && r.match !== "any")) return undefined;
  if (
    !Array.isArray(r.conditions) ||
    !r.conditions.length ||
    r.conditions.length > MAX_PRICE_CONDITIONS
  ) {
    return undefined;
  }
  const conditions: PriceCrossCondition[] = [];
  for (const item of r.conditions) {
    if (!item || typeof item !== "object") return undefined;
    const c = item as Record<string, unknown>;
    if (!CROSS_SOURCES.some((s) => s.id === c.source)) return undefined;
    if (c.direction !== "above" && c.direction !== "below" && c.direction !== "either") {
      return undefined;
    }
    if (
      c.target !== "price" &&
      c.target !== "previous_close" &&
      c.target !== "previous_high" &&
      c.target !== "previous_low"
    ) {
      return undefined;
    }
    if (
      typeof c.level !== "number" ||
      !Number.isFinite(c.level) ||
      (c.target === "price" && c.level <= 0)
    ) {
      return undefined;
    }
    conditions.push({
      source: c.source as CrossSource,
      direction: c.direction,
      target: c.target,
      level: c.target === "price" ? c.level : 0,
    });
  }
  return { type: "price_cross_group", match: r.match, conditions };
}

function sourceValue(bar: Bar, source: CrossSource): number {
  if (source === "hl2") return (bar.high + bar.low) / 2;
  if (source === "hlc3") return (bar.high + bar.low + bar.close) / 3;
  return bar[source];
}

export function evaluatePriceCrossCondition(c: PriceCrossCondition, bars: Bar[]): boolean {
  if (bars.length < 2) return false;
  const prevBar = bars[bars.length - 2]!;
  const curBar = bars[bars.length - 1]!;
  const prev = sourceValue(prevBar, c.source);
  const cur = sourceValue(curBar, c.source);
  let prevLevel = c.level;
  let curLevel = c.level;
  if (c.target !== "price") {
    if (bars.length < 3) return false;
    const before = bars[bars.length - 3]!;
    const key =
      c.target === "previous_close" ? "close" : c.target === "previous_high" ? "high" : "low";
    prevLevel = before[key];
    curLevel = prevBar[key];
  }
  if (![prev, cur, prevLevel, curLevel].every(Number.isFinite)) return false;
  const above = prev <= prevLevel && cur > curLevel;
  const below = prev >= prevLevel && cur < curLevel;
  if (c.direction === "above") return above;
  if (c.direction === "below") return below;
  return above || below;
}

export function evaluatePriceCrossGroup(rule: PriceCrossGroupRule, bars: Bar[]): boolean {
  if (!rule.conditions.length) return false;
  return rule.match === "all"
    ? rule.conditions.every((c) => evaluatePriceCrossCondition(c, bars))
    : rule.conditions.some((c) => evaluatePriceCrossCondition(c, bars));
}

export function describePriceCrossCondition(c: PriceCrossCondition): string {
  const source = CROSS_SOURCES.find((s) => s.id === c.source)?.label ?? c.source;
  const direction =
    c.direction === "above"
      ? "crosses above"
      : c.direction === "below"
        ? "crosses below"
        : "crosses";
  const target =
    c.target === "price"
      ? String(c.level)
      : c.target === "previous_close"
        ? "previous bar close"
        : c.target === "previous_high"
          ? "previous bar high"
          : "previous bar low";
  return `${source} ${direction} ${target}`;
}

export function describePriceCrossGroup(rule: PriceCrossGroupRule): string {
  return rule.conditions
    .map(describePriceCrossCondition)
    .join(rule.match === "all" ? " AND " : " OR ");
}
