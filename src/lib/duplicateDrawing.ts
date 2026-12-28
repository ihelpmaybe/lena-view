import type { Drawing } from "../chart/types.ts";
import { cloneDrawing, offsetDrawing } from "./drawingTools.ts";

export type DuplicateKeyEvent = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

/** Ctrl+D / Cmd+D duplicates the selected drawing. */
export function isDuplicateDrawingHotkey(e: DuplicateKeyEvent): boolean {
  return (
    (e.ctrlKey || e.metaKey) &&
    !e.shiftKey &&
    !e.altKey &&
    e.key.toLowerCase() === "d"
  );
}

export function duplicateDrawing(
  source: Drawing,
  id: string,
  intervalSeconds: number,
): Drawing {
  const step = Number.isFinite(intervalSeconds) && intervalSeconds > 0 ? intervalSeconds : 3600;
  const magnitude = Math.max(Math.abs(source.a.price), Math.abs(source.b.price));
  const priceStep = magnitude > 0 ? magnitude * 0.005 : 1;
  const timeOffset = source.kind === "horz" ? 0 : step * 2;
  const priceOffset = source.kind === "vert" || source.kind === "tweet" ? 0 : priceStep;
  const copy = cloneDrawing(source);
  if (source.barsPattern) copy.barsPattern = structuredClone(source.barsPattern);
  return {
    ...offsetDrawing(copy, timeOffset, priceOffset),
    id,
    locked: false,
    hidden: false,
  };
}
