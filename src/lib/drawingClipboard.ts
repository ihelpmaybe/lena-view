/**
 * Drawing JSON clipboard — local export/import only (no cloud sync).
 */
import type { ChartPoint, Drawing, DrawingKind, DrawingLineStyle } from "../chart/types";
import { isGhostCandle, MAX_GHOST_CANDLES } from "./ghostCandles.ts";
import { sanitizeTweetContent } from "./tweetContent.ts";

export const DRAWING_CLIP_MIME = "application/x-lena-drawings+json";
export const DRAWING_CLIP_VERSION = 1 as const;

export type DrawingClipboardPayload = {
  v: typeof DRAWING_CLIP_VERSION;
  kind: "lena-drawings";
  drawings: Drawing[];
  exportedAt: string;
};

const LINE_STYLES = new Set<DrawingLineStyle>(["solid", "dashed", "dotted"]);

const VALID_DRAWING_KINDS = new Set<DrawingKind>([
  "trend", "ray", "extended", "horz", "horzRay", "vert", "crossLine",
  "measure", "vpFixed", "vpAnchored", "anchoredVwap", "arrow", "rect", "rotatedRect",
  "ellipse", "triangle", "curve", "arc", "doubleCurve", "polyline", "path",
  "fib", "fibExt", "fibChannel", "fibCircles", "fibSpiral", "fibWedge",
  "fibSpeedArcs", "fibSpeed", "fibTimezone", "trendAngle", "info", "sineLine",
  "sector", "highlight", "pitchfork", "pitchfan", "gannFan", "gannBox",
  "gannSquare", "parallel", "text", "callout", "long", "short", "tweet", "barsPattern", "forecast", "projection", "ghostFeed", "circle", "trianglePattern", "gannSquareFixed",
]);

function isSafeHttpUrl(raw: string): boolean {
  return /^https?:\/\//i.test(raw.trim());
}

function sanitizeChartPoint(raw: unknown): ChartPoint | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const pt = raw as Record<string, unknown>;
  if (typeof pt.time !== "number" || !Number.isFinite(pt.time)) return null;
  if (typeof pt.price !== "number" || !Number.isFinite(pt.price)) return null;
  return { time: pt.time as ChartPoint["time"], price: pt.price };
}

export function sanitizeDrawing(raw: unknown): Drawing | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as Record<string, unknown>;
  if (typeof d.id !== "string" || !d.id) return null;
  if (typeof d.kind !== "string" || !VALID_DRAWING_KINDS.has(d.kind as DrawingKind)) return null;
  if (typeof d.color !== "string" || !d.color) return null;
  const a = sanitizeChartPoint(d.a);
  const b = sanitizeChartPoint(d.b);
  if (!a || !b) return null;

  const clean: Drawing = {
    id: d.id,
    kind: d.kind as DrawingKind,
    a,
    b,
    color: d.color,
  };
  if (typeof d.strokeWidth === "number" && Number.isFinite(d.strokeWidth) && d.strokeWidth > 0) {
    clean.strokeWidth = d.strokeWidth;
  }
  if (typeof d.lineStyle === "string" && LINE_STYLES.has(d.lineStyle as DrawingLineStyle)) {
    clean.lineStyle = d.lineStyle as DrawingLineStyle;
  }
  if (typeof d.extendLeft === "boolean") clean.extendLeft = d.extendLeft;
  if (typeof d.extendRight === "boolean") clean.extendRight = d.extendRight;
  if (Array.isArray(d.points)) {
    const pts = d.points.map(sanitizeChartPoint).filter((p): p is ChartPoint => p !== null);
    if (pts.length >= 2) clean.points = pts;
  }
  if (clean.kind === "barsPattern") {
    const raw = d.barsPattern as Partial<NonNullable<Drawing["barsPattern"]>> | undefined;
    if (
      !raw ||
      typeof raw.basePrice !== "number" ||
      !Number.isFinite(raw.basePrice) ||
      !Array.isArray(raw.candles) ||
      raw.candles.length === 0 ||
      raw.candles.length > MAX_GHOST_CANDLES ||
      !raw.candles.every(isGhostCandle)
    ) {
      return null;
    }
    clean.barsPattern = {
      basePrice: raw.basePrice,
      candles: raw.candles.map((c) => ({
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    };
  }
  if (typeof d.text === "string") clean.text = d.text;
  if (typeof d.url === "string" && isSafeHttpUrl(d.url)) clean.url = d.url.trim();
  if (clean.kind === "tweet" && d.tweet && typeof d.tweet === "object") {
    const tweet = d.tweet as Record<string, unknown>;
    if (
      typeof tweet.id === "string" &&
      typeof tweet.url === "string" &&
      isSafeHttpUrl(tweet.url) &&
      typeof tweet.text === "string" &&
      typeof tweet.postedAt === "number" &&
      Number.isFinite(tweet.postedAt)
    ) {
      const content = sanitizeTweetContent(tweet.content);
      clean.tweet = {
        id: tweet.id,
        url: tweet.url,
        text: tweet.text.slice(0, content ? 4000 : 280),
        postedAt: tweet.postedAt,
        ...(content ? { content } : {}),
        ...(typeof tweet.note === "string" && tweet.note ? { note: tweet.note.slice(0, 280) } : {}),
        ...(tweet.priceAnchored === true ? { priceAnchored: true } : {}),
      };
    }
  }
  if (typeof d.hidden === "boolean") clean.hidden = d.hidden;
  if (typeof d.locked === "boolean") clean.locked = d.locked;
  return clean;
}

export function drawingsToClipboardJson(drawings: Drawing[]): string {
  const payload: DrawingClipboardPayload = {
    v: DRAWING_CLIP_VERSION,
    kind: "lena-drawings",
    drawings,
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseDrawingClipboardJson(raw: string): Drawing[] {
  if (typeof raw !== "string") throw new Error("Invalid drawing clipboard JSON");
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid drawing clipboard JSON");
  }
  const obj = parsed as Partial<DrawingClipboardPayload> & { drawings?: unknown };
  const list = Array.isArray(obj.drawings)
    ? obj.drawings
    : Array.isArray(parsed)
      ? (parsed as unknown[])
      : null;
  if (!list) throw new Error("No drawings array in clipboard JSON");
  return list.map(sanitizeDrawing).filter((d): d is Drawing => d !== null);
}

export async function copyDrawingsToClipboard(drawings: Drawing[]): Promise<void> {
  const text = drawingsToClipboardJson(drawings);
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  throw new Error("Clipboard API unavailable");
}

export async function pasteDrawingsFromClipboard(): Promise<Drawing[]> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
    throw new Error("Clipboard API unavailable");
  }
  const raw = await navigator.clipboard.readText();
  return parseDrawingClipboardJson(raw);
}

/** Remap ids so paste does not collide with existing drawings. */
export function remappedDrawingPaste(
  incoming: Drawing[],
  existingIds: Set<string>,
): Drawing[] {
  const used = new Set(existingIds);
  return incoming.map((d, i) => {
    let id = d.id;
    if (used.has(id)) {
      id = `paste-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;
    }
    used.add(id);
    return { ...d, id };
  });
}
