import type { Drawing } from "../chart/types";

/** Max drawing-list snapshots kept for undo (session only). */
export const DRAWING_UNDO_MAX = 40;

export type DrawingUndoStacks = {
  undo: Drawing[][];
  redo: Drawing[][];
};

export function snapshotDrawings(drawings: Drawing[]): Drawing[] {
  return structuredClone(drawings);
}

/** Record `current` on the undo stack and clear redo before applying `next`. */
export function pushDrawingUndo(
  stacks: DrawingUndoStacks,
  current: Drawing[],
  next: Drawing[],
): { stacks: DrawingUndoStacks; next: Drawing[] } {
  const snap = snapshotDrawings(current);
  return {
    stacks: {
      undo: [...stacks.undo.slice(-(DRAWING_UNDO_MAX - 1)), snap],
      redo: [],
    },
    next: snapshotDrawings(next),
  };
}

/** Push a pre-move baseline onto undo (e.g. drag-end `undoBase`). */
export function recordDrawingUndoBase(
  stacks: DrawingUndoStacks,
  undoBase: Drawing[],
): DrawingUndoStacks {
  return {
    undo: [...stacks.undo.slice(-(DRAWING_UNDO_MAX - 1)), snapshotDrawings(undoBase)],
    redo: [],
  };
}

export function undoDrawing(
  stacks: DrawingUndoStacks,
  current: Drawing[],
): { stacks: DrawingUndoStacks; current: Drawing[] } | null {
  if (!stacks.undo.length) return null;
  const prev = stacks.undo[stacks.undo.length - 1]!;
  return {
    stacks: {
      undo: stacks.undo.slice(0, -1),
      redo: [...stacks.redo, snapshotDrawings(current)],
    },
    current: snapshotDrawings(prev),
  };
}

export function redoDrawing(
  stacks: DrawingUndoStacks,
  current: Drawing[],
): { stacks: DrawingUndoStacks; current: Drawing[] } | null {
  if (!stacks.redo.length) return null;
  const next = stacks.redo[stacks.redo.length - 1]!;
  return {
    stacks: {
      undo: [...stacks.undo, snapshotDrawings(current)],
      redo: stacks.redo.slice(0, -1),
    },
    current: snapshotDrawings(next),
  };
}