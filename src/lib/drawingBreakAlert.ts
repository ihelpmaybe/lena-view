import type { Bar } from "../data/ohlc";

/** Stub rule — geometry eval ships when drawing-alert rail is wired to chart overlays. */
export type DrawingBreakRule = {
  type: "drawing_break";
  /** Optional future: tie to a persisted drawing id. */
  drawingId?: string;
};

export type DrawingBreakContext = {
  symbol: string;
  bars: Bar[];
};

/**
 * Honest stub: always false until rail/bbox break detection is implemented.
 * Callers may still surface armed drawing alerts in the panel.
 */
export function evaluateDrawingBreak(
  _rule: DrawingBreakRule,
  _ctx: DrawingBreakContext,
): boolean {
  return false;
}

export const DRAWING_BREAK_STUB_NOTE =
  "Drawing-break alerts are listed locally; price/indicator rules evaluate first.";