/**
 * Measured leg-ratio labels for harmonic pattern overlays (price deltas).
 * Screen midpoints place the SVG text; ratios use chart prices.
 */
import type { ChartPoint, ScreenPoint } from "../chart/types";
import type { PatternToolId } from "./patternTools";

export type PatternRatioLabel = {
  x: number;
  y: number;
  text: string;
};

function leg(a: ChartPoint, b: ChartPoint): number {
  return Math.abs(b.price - a.price);
}

function mid(a: ScreenPoint, b: ScreenPoint): ScreenPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function fmtRatio(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "—";
  return n >= 10 ? n.toFixed(1) : n.toFixed(3);
}

function pushRatio(
  out: PatternRatioLabel[],
  label: string,
  num: number,
  den: number,
  sa: ScreenPoint,
  sb: ScreenPoint,
) {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return;
  if (!Number.isFinite(sa.x) || !Number.isFinite(sa.y) || !Number.isFinite(sb.x) || !Number.isFinite(sb.y)) {
    return;
  }
  const m = mid(sa, sb);
  out.push({
    x: m.x,
    y: m.y - 10,
    text: `${label} ${fmtRatio(num / den)}`,
  });
}

/** Tools that show measured Fibonacci-style leg ratios on the polyline. */
export function patternShowsRatios(
  tool: string,
): tool is Extract<PatternToolId, "abcdPattern" | "xabcdPattern" | "cypherPattern"> {
  return tool === "abcdPattern" || tool === "xabcdPattern" || tool === "cypherPattern";
}

/**
 * Build SVG labels for completed (or draft) pattern vertices.
 * Needs matching chart + screen point counts.
 */
export function patternRatioLabels(
  tool: string,
  chartPts: ChartPoint[],
  screenPts: ScreenPoint[],
): PatternRatioLabel[] {
  if (!patternShowsRatios(tool)) return [];
  const n = Math.min(chartPts.length, screenPts.length);
  if (n < 3) return [];
  const c = chartPts;
  const s = screenPts;
  const out: PatternRatioLabel[] = [];

  if (tool === "abcdPattern" && n >= 4) {
    const ab = leg(c[0], c[1]);
    const bc = leg(c[1], c[2]);
    const cd = leg(c[2], c[3]);
    pushRatio(out, "BC/AB", bc, ab, s[1], s[2]);
    pushRatio(out, "CD/AB", cd, ab, s[2], s[3]);
    pushRatio(out, "CD/BC", cd, bc, s[2], s[3]);
    return out;
  }

  if ((tool === "xabcdPattern" || tool === "cypherPattern") && n >= 5) {
    const xa = leg(c[0], c[1]);
    const ab = leg(c[1], c[2]);
    const bc = leg(c[2], c[3]);
    const cd = leg(c[3], c[4]);
    const xc = leg(c[0], c[3]);
    const xd = leg(c[0], c[4]);
    pushRatio(out, "AB/XA", ab, xa, s[1], s[2]);
    pushRatio(out, "BC/AB", bc, ab, s[2], s[3]);
    pushRatio(out, "CD/BC", cd, bc, s[3], s[4]);
    if (tool === "cypherPattern") {
      pushRatio(out, "XC/XA", xc, xa, s[0], s[3]);
      pushRatio(out, "XD/XC", xd, xc, s[3], s[4]);
    } else {
      pushRatio(out, "AD/XA", leg(c[1], c[4]), xa, s[1], s[4]);
      pushRatio(out, "CD/XA", cd, xa, s[3], s[4]);
    }
    return out;
  }

  return out;
}
