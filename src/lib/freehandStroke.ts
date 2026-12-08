/**
 * Freehand brush / highlighter stroke style (width + opacity).
 * Encoded on Drawing.text so SVG overlay can restyle without a second stack.
 */

export type FreehandStrokeKind = "brush" | "highlighter";

export type FreehandStrokeStyle = {
  kind: FreehandStrokeKind;
  width: number;
  opacity: number;
};

const BRUSH_RE = /^@lena:brush:w=([0-9]*\.?[0-9]+):o=([0-9]*\.?[0-9]+)$/i;
const HL_RE = /^@lena:hl(?::w=([0-9]*\.?[0-9]+):o=([0-9]*\.?[0-9]+))?$/i;

export const DEFAULT_BRUSH: FreehandStrokeStyle = {
  kind: "brush",
  width: 3.5,
  opacity: 0.85,
};

export const DEFAULT_HIGHLIGHTER: FreehandStrokeStyle = {
  kind: "highlighter",
  width: 14,
  opacity: 0.42,
};

export function clampStrokeWidth(raw: number): number {
  if (!Number.isFinite(raw)) return DEFAULT_BRUSH.width;
  return Math.min(48, Math.max(1, Math.round(raw * 10) / 10));
}

export function clampStrokeOpacity(raw: number): number {
  if (!Number.isFinite(raw)) return DEFAULT_BRUSH.opacity;
  return Math.min(1, Math.max(0.05, Math.round(raw * 100) / 100));
}

export function encodeFreehandStroke(style: FreehandStrokeStyle): string {
  const w = clampStrokeWidth(style.width);
  const o = clampStrokeOpacity(style.opacity);
  if (style.kind === "highlighter") return `@lena:hl:w=${w}:o=${o}`;
  return `@lena:brush:w=${w}:o=${o}`;
}

export function parseFreehandStroke(text?: string): FreehandStrokeStyle {
  if (!text) return { ...DEFAULT_HIGHLIGHTER };
  const brush = text.match(BRUSH_RE);
  if (brush) {
    return {
      kind: "brush",
      width: clampStrokeWidth(Number(brush[1])),
      opacity: clampStrokeOpacity(Number(brush[2])),
    };
  }
  const hl = text.match(HL_RE);
  if (hl) {
    return {
      kind: "highlighter",
      width: hl[1] != null ? clampStrokeWidth(Number(hl[1])) : DEFAULT_HIGHLIGHTER.width,
      opacity: hl[2] != null ? clampStrokeOpacity(Number(hl[2])) : DEFAULT_HIGHLIGHTER.opacity,
    };
  }
  return { ...DEFAULT_HIGHLIGHTER };
}

export function defaultFreehandStrokeForTool(tool: string): FreehandStrokeStyle {
  if (tool === "brush") return { ...DEFAULT_BRUSH };
  return { ...DEFAULT_HIGHLIGHTER };
}

export function freehandStrokeLabel(style: FreehandStrokeStyle): string {
  return style.kind === "brush" ? "Brush" : "Highlighter";
}
