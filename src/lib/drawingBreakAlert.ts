import type { Bar } from "../data/ohlc";
import type { ChartPoint, Drawing } from "../chart/types";

export type DrawingBreakRule = {
  type: "drawing_break";
  /** Persisted drawing id; when omitted, evaluate all visible supported drawings. */
  drawingId?: string;
};

export type DrawingBreakContext = {
  symbol: string;
  bars: Bar[];
  drawings?: readonly Drawing[];
};

function timePosition(bars: Bar[], time: number): number {
  if (bars.length < 2) return 0;
  if (time <= bars[0]!.time) {
    const step = bars[1]!.time - bars[0]!.time || 1;
    return (time - bars[0]!.time) / step;
  }
  const last = bars.length - 1;
  if (time >= bars[last]!.time) {
    const step = bars[last]!.time - bars[last - 1]!.time || 1;
    return last + (time - bars[last]!.time) / step;
  }
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (bars[mid]!.time <= time) lo = mid;
    else hi = mid;
  }
  const step = bars[hi]!.time - bars[lo]!.time || 1;
  return lo + (time - bars[lo]!.time) / step;
}

const crossed = (prev: number, cur: number, a: number, b: number) =>
  [prev, cur, a, b].every(Number.isFinite) &&
  ((prev <= a && cur > b) || (prev >= a && cur < b));

/** Evaluate whether the latest close crossed a drawing or exited a drawn region. */
export function evaluateDrawingBreak(
  rule: DrawingBreakRule,
  ctx: DrawingBreakContext,
): boolean {
  const { bars } = ctx;
  if (bars.length < 2 || !ctx.drawings?.length) return false;
  const prevIndex = bars.length - 2;
  const curIndex = bars.length - 1;
  const prev = bars[prevIndex]!.close;
  const cur = bars[curIndex]!.close;
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return false;

  const point = (p: ChartPoint) => ({ x: timePosition(bars, p.time), y: p.price });

  for (const d of ctx.drawings) {
    if (d.hidden || (rule.drawingId && d.id !== rule.drawingId)) continue;
    const a = point(d.a);
    const b = point(d.b);
    const line = (x: number) =>
      b.x === a.x ? a.y : a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);

    if (d.kind === "horz" || d.kind === "crossLine") {
      if (crossed(prev, cur, a.y, a.y)) return true;
      continue;
    }
    if (d.kind === "horzRay") {
      if (curIndex >= a.x && crossed(prev, cur, a.y, a.y)) return true;
      continue;
    }
    if (["trend", "ray", "extended", "arrow", "trendAngle", "info"].includes(d.kind)) {
      if (a.x === b.x) continue;
      const lo = Math.min(a.x, b.x);
      const hi = Math.max(a.x, b.x);
      let active = curIndex >= lo && curIndex <= hi;
      if (d.kind === "extended") active = true;
      else if (d.kind === "ray") active = b.x >= a.x ? curIndex >= a.x : curIndex <= a.x;
      if (d.extendLeft && curIndex < lo) active = true;
      if (d.extendRight && curIndex > hi) active = true;
      if (active && crossed(prev, cur, line(prevIndex), line(curIndex))) return true;
      continue;
    }

    let region: ((x: number) => [number, number]) | null = null;
    if (d.kind === "parallel" || d.kind === "fibChannel") {
      const third = d.points && d.points.length >= 3 ? point(d.points[2]!) : null;
      if (third && a.x !== b.x) {
        if (d.text === "lena-channel:regres") {
          if (curIndex >= Math.min(a.x, b.x) && crossed(prev, cur, line(prevIndex), line(curIndex))) return true;
          continue;
        } else if (d.text === "lena-channel:disjoint" && d.points && d.points.length >= 4) {
          const fourth = point(d.points[3]!);
          const second = (x: number) => fourth.x === third.x
            ? third.y
            : third.y + ((x - third.x) / (fourth.x - third.x)) * (fourth.y - third.y);
          region = (x) => [line(x), second(x)];
        } else if (d.text === "lena-channel:flatTop") {
          region = (x) => [line(x), third.y];
        } else {
          const offset = third.y - line(third.x);
          region = (x) => [line(x), line(x) + offset];
        }
      }
    } else if (d.kind === "rect" || d.kind === "ellipse") {
      const lo = Math.min(a.y, b.y);
      const hi = Math.max(a.y, b.y);
      region = () => [lo, hi];
    }
    if (region) {
      const [p1, p2] = region(prevIndex);
      const [c1, c2] = region(curIndex);
      const insidePrev = prev >= Math.min(p1, p2) && prev <= Math.max(p1, p2);
      const insideCur = cur >= Math.min(c1, c2) && cur <= Math.max(c1, c2);
      const start = Math.min(a.x, b.x);
      if (curIndex >= start && insidePrev && !insideCur) return true;
    }
  }
  return false;
}

/** Retained for compatibility with existing package consumers. */
export const DRAWING_BREAK_STUB_NOTE =
  "Drawing-break alerts trigger when the closing price crosses a visible drawing.";
