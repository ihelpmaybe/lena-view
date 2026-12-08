/** Text annotation variant + label encoding (`Drawing.text` on kind `text`). */

const PREFIX = "lena-annot:";

export type AnnotationVariant =
  | "text"
  | "note"
  | "anchoredText"
  | "signpost"
  | "priceNote"
  | "emoji"
  | "sticker"
  | "icon";

export type ParsedAnnotation = {
  variant: AnnotationVariant;
  label: string;
};

const VARIANT_SET = new Set<string>([
  "text",
  "note",
  "anchoredText",
  "signpost",
  "priceNote",
  "emoji",
  "sticker",
  "icon",
]);

export function encodeAnnotationText(variant: string, label: string): string {
  return `${PREFIX}${variant}|${label}`;
}

export function parseAnnotationText(text?: string): ParsedAnnotation | null {
  if (!text?.startsWith(PREFIX)) return null;
  const body = text.slice(PREFIX.length);
  const sep = body.indexOf("|");
  if (sep < 0) return null;
  const variant = body.slice(0, sep);
  if (!VARIANT_SET.has(variant)) return null;
  return { variant: variant as AnnotationVariant, label: body.slice(sep + 1) };
}

export function annotationDisplayLabel(text?: string, fallback = "Text"): string {
  const parsed = parseAnnotationText(text);
  if (parsed) return parsed.label || fallback;
  return text ?? fallback;
}

export function annotationVariant(text?: string, color?: string): AnnotationVariant {
  const parsed = parseAnnotationText(text);
  if (parsed) return parsed.variant;
  if (color === "#f0b90b") return "note";
  return "text";
}

export function annotationObjectTreeLabel(text?: string, color?: string): string {
  const v = annotationVariant(text, color);
  switch (v) {
    case "anchoredText":
      return "Anchored Text";
    case "signpost":
      return "Signpost";
    case "priceNote":
      return "Price Label";
    case "note":
      return "Note";
    case "emoji":
      return "Emoji";
    case "sticker":
      return "Sticker";
    case "icon":
      return "Icon";
    default:
      return "Text";
  }
}

export function annotationBubbleWidth(label: string): number {
  return Math.min(280, Math.max(48, label.length * 7.2 + 16));
}