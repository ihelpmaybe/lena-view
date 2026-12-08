/**
 * Local emoji / sticker / SVG icon glyphs for chart annotations (no CDN, no TV stickers API).
 */

export const DEFAULT_EMOJI_GLYPH = "🎯";
export const DEFAULT_STICKER_GLYPH = "⭐";

/** Curated one-click picks for the icon tool (stored as `icon:<key>` in Drawing.text). */
export const LOCAL_ICON_KEYS = ["star", "bolt", "flag", "target", "diamond"] as const;
export type LocalIconKey = (typeof LOCAL_ICON_KEYS)[number];

/** Simple 24×24 path strokes — rendered with currentColor on chart overlay. */
export const LOCAL_ICON_PATHS: Record<LocalIconKey, string> = {
  star: "M12 3l2.4 6.8H22l-5.6 4.1 2.1 6.9L12 16.8 5.5 20.8l2.1-6.9L2 9.8h7.6L12 3z",
  bolt: "M13 2L4 14h6l-1 8 9-12h-6l1-8z",
  flag: "M6 4v16M6 4h11l-2.5 4L17 12H6",
  target: "M12 3a9 9 0 100 18 9 9 0 000-18zm0 5a4 4 0 110 8 4 4 0 010-8z",
  diamond: "M12 3l8 7-8 11-8-11 8-7z",
};

const ICON_PREFIX = "icon:";

export function iconGlyphKey(text: string): LocalIconKey | null {
  if (!text.startsWith(ICON_PREFIX)) return null;
  const key = text.slice(ICON_PREFIX.length) as LocalIconKey;
  return LOCAL_ICON_KEYS.includes(key) ? key : null;
}

export function encodeIconGlyph(key: LocalIconKey): string {
  return `${ICON_PREFIX}${key}`;
}

export function defaultGlyphForTool(tool: string): string {
  if (tool === "emoji") return DEFAULT_EMOJI_GLYPH;
  if (tool === "sticker") return DEFAULT_STICKER_GLYPH;
  if (tool === "icon") return "star";
  return "Text";
}

/** True for emoji / sticker tools (single grapheme markers, no boxed label). */
export function isLooseGlyphText(tool: string, text: string): boolean {
  if (tool === "emoji" || text === DEFAULT_EMOJI_GLYPH) return true;
  if (tool === "sticker" || text === DEFAULT_STICKER_GLYPH) return true;
  if (iconGlyphKey(text)) return true;
  return false;
}