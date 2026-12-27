/**
 * Channel / pitchfork / fib-time drawing variants (stored on Drawing.text).
 */
import type { UTCTimestamp } from "../chart/canvasChart";
import type { ChartPoint, ScreenPoint } from "../chart/types";

const CHANNEL_PREFIX = "lena-channel:";
const PITCHFORK_PREFIX = "lena-pitchfork:";
const FIBTIME_PREFIX = "lena-fibtime:";

export type ChannelVariant = "parallel" | "disjoint" | "flatTop" | "regres";
export type PitchforkVariant = "andrews" | "schiff" | "modifiedSchiff" | "inside";
export type FibTimeVariant = "timezone" | "trendBased";

const CHANNEL_NAMES: Record<ChannelVariant, string> = {
  parallel: "Parallel Channel",
  disjoint: "Disjoint Channel",
  flatTop: "Flat Top/Bottom",
  regres: "Regression Trend",
};

const PITCHFORK_NAMES: Record<PitchforkVariant, string> = {
  andrews: "Andrews Pitchfork",
  schiff: "Schiff Pitchfork",
  modifiedSchiff: "Modified Schiff",
  inside: "Inside Pitchfork",
};

export function encodeChannelVariant(
  tool: string,
): `${typeof CHANNEL_PREFIX}${ChannelVariant}` | undefined {
  if (tool === "disjoint") return `${CHANNEL_PREFIX}disjoint`;
  if (tool === "flatTop") return `${CHANNEL_PREFIX}flatTop`;
  if (tool === "regres") return `${CHANNEL_PREFIX}regres`;
  return undefined;
}

export function parseChannelVariant(text?: string): ChannelVariant | null {
  if (!text?.startsWith(CHANNEL_PREFIX)) return null;
  const v = text.slice(CHANNEL_PREFIX.length);
  return Object.prototype.hasOwnProperty.call(CHANNEL_NAMES, v) ? (v as ChannelVariant) : null;
}

export function channelVariantLabel(variant: ChannelVariant): string {
  return CHANNEL_NAMES[variant];
}

export function encodePitchforkVariant(
  tool: string,
): `${typeof PITCHFORK_PREFIX}${PitchforkVariant}` | undefined {
  if (tool === "schiff") return `${PITCHFORK_PREFIX}schiff`;
  if (tool === "modifiedSchiff") return `${PITCHFORK_PREFIX}modifiedSchiff`;
  if (tool === "insidePitchfork") return `${PITCHFORK_PREFIX}inside`;
  if (tool === "pitchfork") return `${PITCHFORK_PREFIX}andrews`;
  return undefined;
}

export function parsePitchforkVariant(text?: string): PitchforkVariant {
  if (!text?.startsWith(PITCHFORK_PREFIX)) return "andrews";
  const v = text.slice(PITCHFORK_PREFIX.length);
  return Object.prototype.hasOwnProperty.call(PITCHFORK_NAMES, v)
    ? (v as PitchforkVariant)
    : "andrews";
}

export function pitchforkVariantLabel(variant: PitchforkVariant): string {
  return PITCHFORK_NAMES[variant];
}

export function encodeFibTimeVariant(
  tool: string,
): `${typeof FIBTIME_PREFIX}${FibTimeVariant}` | undefined {
  if (tool === "fibTrendTime") return `${FIBTIME_PREFIX}trendBased`;
  return undefined;
}

export function parseFibTimeVariant(text?: string): FibTimeVariant {
  if (text?.startsWith(FIBTIME_PREFIX)) {
    const v = text.slice(FIBTIME_PREFIX.length) as FibTimeVariant;
    if (v === "trendBased" || v === "timezone") return v;
  }
  return "timezone";
}

export function fibTimeVariantLabel(variant: FibTimeVariant): string {
  return variant === "trendBased" ? "Trend-Based Fib Time" : "Fib Time Zone";
}

/** Disjoint channel: two independent rails (4 anchors). */
export function disjointChannelRails(
  verts: ScreenPoint[],
): [[ScreenPoint, ScreenPoint], [ScreenPoint, ScreenPoint]] | null {
  if (verts.length < 4) return null;
  return [
    [verts[0], verts[1]],
    [verts[2], verts[3]],
  ];
}

/** Flat top/bottom: sloped rail sa→sb; opposite rail horizontal at sc.y. */
export function flatTopChannelRails(
  sa: ScreenPoint,
  sb: ScreenPoint,
  sc: ScreenPoint,
): [[ScreenPoint, ScreenPoint], [ScreenPoint, ScreenPoint]] {
  const flatY = sc.y;
  const x0 = Math.min(sa.x, sb.x);
  const x1 = Math.max(sa.x, sb.x);
  return [
    [sa, sb],
    [
      { x: x0, y: flatY },
      { x: x1, y: flatY },
    ],
  ];
}

/** Least-squares regression through bar closes in [tA, tB] (mean-centered for timestamp precision). */
export function regressionLineChartPoints(
  bars: { time: UTCTimestamp; close: number }[],
  tA: UTCTimestamp,
  tB: UTCTimestamp,
): { a: ChartPoint; b: ChartPoint } | null {
  const numA = Number(tA);
  const numB = Number(tB);
  if (!Number.isFinite(numA) || !Number.isFinite(numB)) return null;
  const lo = Math.min(numA, numB);
  const hi = Math.max(numA, numB);
  const samples: { x: number; y: number }[] = [];
  for (const bar of bars) {
    const t = Number(bar.time);
    if (!Number.isFinite(t) || !Number.isFinite(bar.close)) continue;
    if (t < lo || t > hi) continue;
    samples.push({ x: t, y: bar.close });
  }
  const n = samples.length;
  if (n < 2) return null;
  let sumX = 0;
  let sumY = 0;
  for (const s of samples) {
    sumX += s.x;
    sumY += s.y;
  }
  const xMean = sumX / n;
  const yMean = sumY / n;
  let sxx = 0;
  let sxy = 0;
  for (const s of samples) {
    const dx = s.x - xMean;
    sxx += dx * dx;
    sxy += dx * (s.y - yMean);
  }
  if (sxx < 1e-12) return null;
  const m = sxy / sxx;
  return {
    a: { time: tA, price: yMean + m * (numA - xMean) },
    b: { time: tB, price: yMean + m * (numB - xMean) },
  };
}