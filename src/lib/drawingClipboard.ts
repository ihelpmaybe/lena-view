/**
 * Drawing JSON clipboard — local export/import only (no cloud sync).
 */
import type { Drawing } from "../chart/types";

export const DRAWING_CLIP_MIME = "application/x-lena-drawings+json";
export const DRAWING_CLIP_VERSION = 1 as const;

export type DrawingClipboardPayload = {
  v: typeof DRAWING_CLIP_VERSION;
  kind: "lena-drawings";
  drawings: Drawing[];
  exportedAt: string;
};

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
  return list.filter(isDrawingShape) as Drawing[];
}

function isDrawingShape(x: unknown): x is Drawing {
  if (!x || typeof x !== "object") return false;
  const d = x as Partial<Drawing>;
  return (
    typeof d.id === "string" &&
    typeof d.kind === "string" &&
    typeof d.color === "string" &&
    !!d.a &&
    typeof (d.a as { price?: unknown }).price === "number" &&
    !!d.b &&
    typeof (d.b as { price?: unknown }).price === "number"
  );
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
  return incoming.map((d, i) => {
    let id = d.id;
    if (existingIds.has(id)) {
      id = `paste-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;
    }
    existingIds.add(id);
    return { ...d, id };
  });
}
