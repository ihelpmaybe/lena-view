import { useCallback, useRef, useState } from "react";
import type { Drawing, DrawingKind } from "../chart/types";
import type { DrawToolId } from "../data/tools";
import {
  DRAWING_UNDO_MAX,
  recordDrawingUndoBase,
  redoDrawing,
  snapshotDrawings,
  undoDrawing,
} from "../lib/drawingUndoStack";
import {
  copyDrawingsToClipboard,
  pasteDrawingsFromClipboard,
  remappedDrawingPaste,
} from "../lib/drawingClipboard";
import {
  toolIdForDrawingKind,
  type DrawingTemplate,
} from "../lib/drawingTemplates";

type DrawingHistoryState = {
  drawings: Drawing[];
  undo: Drawing[][];
  redo: Drawing[][];
};

const EMPTY_HISTORY: DrawingHistoryState = {
  drawings: [],
  undo: [],
  redo: [],
};

/**
 * Atomic drawing + undo/redo state.
 * Keeping `drawings`, `undo`, and `redo` in one state object guarantees
 * React 19 StrictMode updater purity (zero nested `setState` calls).
 */
export function useDeskDrawings(setTool: (tool: DrawToolId) => void) {
  const [history, setHistory] = useState<DrawingHistoryState>(EMPTY_HISTORY);
  const [selectedDrawing, setSelectedDrawing] = useState<string | null>(null);
  const [placementColor, setPlacementColor] = useState<string | null>(null);
  const [lockDrawings, setLockDrawings] = useState(false);
  const [hideDrawings, setHideDrawings] = useState(false);

  const drawingsRef = useRef<Drawing[]>(history.drawings);
  drawingsRef.current = history.drawings;

  const commitDrawings = useCallback((buildNext: (current: Drawing[]) => Drawing[]) => {
    setHistory((h) => {
      const built = buildNext(h.drawings);
      if (built === h.drawings) return h;
      return {
        drawings: snapshotDrawings(built),
        undo: [...h.undo.slice(-(DRAWING_UNDO_MAX - 1)), snapshotDrawings(h.drawings)],
        redo: [],
      };
    });
  }, []);

  const addDrawing = useCallback(
    (d: Drawing) => {
      commitDrawings((current) => [...current, d]);
      setSelectedDrawing(d.id);
      setPlacementColor(null);
    },
    [commitDrawings],
  );

  const clearDrawings = useCallback(() => {
    setHistory((h) => {
      if (!h.drawings.length) return h;
      return {
        drawings: [],
        undo: [...h.undo.slice(-(DRAWING_UNDO_MAX - 1)), snapshotDrawings(h.drawings)],
        redo: [],
      };
    });
    setSelectedDrawing(null);
  }, []);

  const removeDrawing = useCallback(
    (id: string) => {
      commitDrawings((current) => {
        const next = current.filter((d) => d.id !== id);
        return next.length === current.length ? current : next;
      });
      setSelectedDrawing((sel) => (sel === id ? null : sel));
    },
    [commitDrawings],
  );

  const updateDrawing = useCallback(
    (id: string, patch: Partial<Drawing>) => {
      commitDrawings((current) => {
        let matched = false;
        const next = current.map((d) => {
          if (d.id !== id) return d;
          matched = true;
          return { ...d, ...patch };
        });
        return matched ? next : current;
      });
    },
    [commitDrawings],
  );

  const replaceDrawings = useCallback(
    (next: Drawing[], meta?: { undoBase?: Drawing[] }) => {
      setHistory((h) => {
        if (meta?.undoBase) {
          const stacks = recordDrawingUndoBase(
            { undo: h.undo, redo: [] },
            meta.undoBase,
          );
          return {
            drawings: snapshotDrawings(next),
            undo: stacks.undo,
            redo: stacks.redo,
          };
        }
        return { ...h, drawings: next };
      });
    },
    [],
  );

  const undoDraw = useCallback(() => {
    setHistory((h) => {
      const res = undoDrawing({ undo: h.undo, redo: h.redo }, h.drawings);
      if (!res) return h;
      return {
        drawings: res.current,
        undo: res.stacks.undo,
        redo: res.stacks.redo,
      };
    });
  }, []);

  const redoDraw = useCallback(() => {
    setHistory((h) => {
      const res = redoDrawing({ undo: h.undo, redo: h.redo }, h.drawings);
      if (!res) return h;
      return {
        drawings: res.current,
        undo: res.stacks.undo,
        redo: res.stacks.redo,
      };
    });
  }, []);

  const applyDrawingTemplate = useCallback(
    (tpl: DrawingTemplate) => {
      setPlacementColor(tpl.color);
      setTool(toolIdForDrawingKind(tpl.kind) as DrawToolId);
    },
    [setTool],
  );

  const exportDrawingsClipboard = useCallback(async () => {
    await copyDrawingsToClipboard(drawingsRef.current);
  }, []);

  const importDrawingsClipboard = useCallback(async () => {
    const incoming = await pasteDrawingsFromClipboard();
    if (!incoming.length) return;
    commitDrawings((current) => {
      const ids = new Set(current.map((d) => d.id));
      const next = remappedDrawingPaste(incoming, ids);
      if (!next.length) return current;
      return [...current, ...next];
    });
  }, [commitDrawings]);

  const toggleDrawingHidden = useCallback(
    (id: string) => {
      commitDrawings((current) =>
        current.map((d) => (d.id === id ? { ...d, hidden: !d.hidden } : d)),
      );
    },
    [commitDrawings],
  );

  const toggleDrawingLocked = useCallback(
    (id: string) => {
      commitDrawings((current) =>
        current.map((d) => (d.id === id ? { ...d, locked: !d.locked } : d)),
      );
    },
    [commitDrawings],
  );

  const setDrawingKindHidden = useCallback(
    (kind: DrawingKind, hidden: boolean) => {
      commitDrawings((current) =>
        current.map((d) => (d.kind === kind ? { ...d, hidden } : d)),
      );
    },
    [commitDrawings],
  );

  const setDrawingKindLocked = useCallback(
    (kind: DrawingKind, locked: boolean) => {
      commitDrawings((current) =>
        current.map((d) => (d.kind === kind ? { ...d, locked } : d)),
      );
    },
    [commitDrawings],
  );

  const setAllDrawingsLocked = useCallback(
    (locked: boolean) => {
      setLockDrawings(locked);
      commitDrawings((current) =>
        current.length ? current.map((d) => ({ ...d, locked })) : current,
      );
    },
    [commitDrawings],
  );

  return {
    drawings: history.drawings,
    addDrawing,
    clearDrawings,
    removeDrawing,
    replaceDrawings,
    updateDrawing,
    exportDrawingsClipboard,
    importDrawingsClipboard,
    undoDraw,
    redoDraw,
    canUndo: history.undo.length > 0,
    canRedo: history.redo.length > 0,
    selectedDrawing,
    setSelectedDrawing,
    placementColor,
    setPlacementColor,
    applyDrawingTemplate,
    lockDrawings,
    setLockDrawings,
    setAllDrawingsLocked,
    hideDrawings,
    setHideDrawings,
    drawCount: history.drawings.length,
    toggleDrawingHidden,
    toggleDrawingLocked,
    setDrawingKindHidden,
    setDrawingKindLocked,
  };
}
