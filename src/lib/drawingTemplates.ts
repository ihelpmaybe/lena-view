import type { Drawing, DrawingKind } from "../chart/types";

const STORAGE_KEY = "lena-view.drawing-templates.v1";

export type DrawingTemplate = {
  id: string;
  name: string;
  kind: DrawingKind;
  color: string;
  text?: string;
};

function readAll(): DrawingTemplate[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    const out: DrawingTemplate[] = [];
    for (const item of v) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const row = item as Record<string, unknown>;
      if (
        typeof row.id === "string" &&
        row.id &&
        typeof row.name === "string" &&
        typeof row.kind === "string" &&
        typeof row.color === "string"
      ) {
        const clean: DrawingTemplate = {
          id: row.id,
          name: row.name,
          kind: row.kind as DrawingKind,
          color: row.color,
        };
        if (typeof row.text === "string") clean.text = row.text;
        out.push(clean);
      }
      if (out.length >= 24) break;
    }
    return out;
  } catch {
    return [];
  }
}

function writeAll(rows: DrawingTemplate[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, 24)));
  } catch {
    /* quota / private mode */
  }
}

export function listDrawingTemplates(): DrawingTemplate[] {
  return readAll();
}

export function saveDrawingTemplate(input: {
  name: string;
  kind: DrawingKind;
  color: string;
  text?: string;
}): DrawingTemplate {
  const id = `tpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const row: DrawingTemplate = { id, ...input };
  writeAll([row, ...readAll()]);
  return row;
}

export function removeDrawingTemplate(id: string): void {
  writeAll(readAll().filter((t) => t.id !== id));
}

export function templateFromDrawing(d: Drawing, name?: string): DrawingTemplate {
  return saveDrawingTemplate({
    name: name?.trim() || drawingTemplateDefaultName(d.kind),
    kind: d.kind,
    color: d.color,
    text: d.text,
  });
}

function drawingTemplateDefaultName(kind: DrawingKind): string {
  return kind.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

/** Best-effort tool id for placing a template kind on the left rail. */
export function toolIdForDrawingKind(kind: DrawingKind): string {
  const map: Partial<Record<DrawingKind, string>> = {
    trend: "trend",
    ray: "ray",
    extended: "extended",
    horz: "horz",
    horzRay: "horzRay",
    vert: "vert",
    crossLine: "crossLine",
    measure: "measure",
    anchoredVwap: "anchoredVwap",
    fib: "fibRetrace",
    fibExt: "fibExt",
    parallel: "parallelChannel",
    rect: "rect",
    ellipse: "ellipse",
    text: "text",
    arrow: "arrowMarker",
    long: "longPosition",
    short: "shortPosition",
  };
  return map[kind] ?? "trend";
}