import type { Bar } from "../data/ohlc";
import type { Drawing } from "../chart/types";
import {
  evaluateDrawingBreak,
  type DrawingBreakRule,
} from "./drawingBreakAlert.ts";
import { rsi } from "./indicators.ts";
import { evaluatePriceCrossGroup, type PriceCrossGroupRule } from "./priceCrossConditions.ts";

export type PriceCrossRule =
  | { type: "price_cross_above"; level: number }
  | { type: "price_cross_below"; level: number };

export type IndicatorCrossRule =
  | { type: "rsi_cross_above"; period: number; level: number }
  | { type: "rsi_cross_below"; period: number; level: number };

export type AlertRule = PriceCrossRule | PriceCrossGroupRule | IndicatorCrossRule | DrawingBreakRule;

export type AlertEvalContext = {
  symbol: string;
  bars: Bar[];
  drawings?: readonly Drawing[];
};

function lastTwoCloses(bars: Bar[]): [number, number] | null {
  if (bars.length < 2) return null;
  const prev = bars[bars.length - 2]!.close;
  const cur = bars[bars.length - 1]!.close;
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return null;
  return [prev, cur];
}

export function evaluatePriceCross(rule: PriceCrossRule, bars: Bar[]): boolean {
  if (!Number.isFinite(rule.level)) return false;
  const pair = lastTwoCloses(bars);
  if (!pair) return false;
  const [prev, cur] = pair;
  if (rule.type === "price_cross_above") {
    return prev <= rule.level && cur > rule.level;
  }
  return prev >= rule.level && cur < rule.level;
}

export function evaluateIndicatorCross(rule: IndicatorCrossRule, bars: Bar[]): boolean {
  if (!Number.isFinite(rule.level) || !Number.isFinite(rule.period) || rule.period < 1) {
    return false;
  }
  const line = rsi(bars, rule.period);
  if (line.length < 2) return false;
  const prev = line[line.length - 2]!.value;
  const cur = line[line.length - 1]!.value;
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return false;
  if (rule.type === "rsi_cross_above") {
    return prev <= rule.level && cur > rule.level;
  }
  return prev >= rule.level && cur < rule.level;
}

export function evaluateAlertRule(rule: AlertRule, ctx: AlertEvalContext): boolean {
  if (!ctx.bars.length) return false;
  if (rule.type === "price_cross_above" || rule.type === "price_cross_below") {
    return evaluatePriceCross(rule, ctx.bars);
  }
  if (rule.type === "price_cross_group") {
    return evaluatePriceCrossGroup(rule, ctx.bars);
  }
  if (rule.type === "drawing_break") {
    return evaluateDrawingBreak(rule, ctx);
  }
  return evaluateIndicatorCross(rule, ctx.bars);
}