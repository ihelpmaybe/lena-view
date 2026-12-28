import { useCallback, useRef, useState } from "react";
import { sanitizeDrawing } from "../lib/drawingClipboard";
import { loadDeskValue, usePersistentState, useSaveDeskValue } from "./usePersistentState";
import type { Drawing, DrawingKind, TweetContent } from "../chart/types";
import type { DrawToolId } from "../data/tools";
import {
  DRAWING_UNDO_MAX,
  recordDrawingUndoBase,
  redoDrawing,
  snapshotDrawings,
  undoDrawing,
} from "../lib/drawingUndoStack";
import type { DrawingTemplate } from "../lib/drawingTemplates";
import { deletableObjectTreeIds, deleteObjectTreeDrawings } from "../lib/objectTreeSelection";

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

function isUnlockOrVisibilityOnlyPatch(patch: Partial<Drawing>): boolean {
  const keys = Object.keys(patch) as (keyof Drawing)[];
  if (!keys.length) return false;
  return keys.every((k) => k === "locked" || k === "hidden");
}

/**
 * Atomic drawing + undo/redo state.
 * Keeping `drawings`, `undo`, and `redo` in one state object guarantees
 * React 19 StrictMode updater purity (zero nested `setState` calls).
 */
export function useDeskDrawings(setTool: (tool: DrawToolId) => void) {
  const [history, setHistory] = useState<DrawingHistoryState>(() => {
    const drawings = loadDeskValue<Drawing[]>("drawings", [], (value) => {
      if (!Array.isArray(value)) return undefined;
      const ids = new Set<string>();
      const restored: Drawing[] = [];
      for (const raw of value) {
        const clean = sanitizeDrawing(raw);
        if (!clean || ids.has(clean.id)) continue;
        ids.add(clean.id);
        // Clipboard limits should not alter drawings saved by this app.
        if (typeof raw.text === "string") clean.text = raw.text;
        if (clean.tweet && raw.tweet) {
          clean.tweet.text = raw.tweet.text;
          if (typeof raw.tweet.note === "string") clean.tweet.note = raw.tweet.note;
        }
        restored.push(clean);
      }
      return restored;
    });
    return drawings.length ? { ...EMPTY_HISTORY, drawings } : EMPTY_HISTORY;
  });
  useSaveDeskValue("drawings", history.drawings);
  const [selectedDrawingRaw, setSelectedDrawing] = usePersistentState<string | null>(
    "selectedDrawing", null,
    (v) => v === null || typeof v === "string" ? v as string | null : undefined,
  );
  const [placementColor, setPlacementColor] = usePersistentState<string | null>(
    "placementColor", null,
    (v) => v === null || typeof v === "string" ? v as string | null : undefined,
  );
  const [lockDrawings, setLockDrawings] = usePersistentState("lockDrawings", false);
  const [hideDrawings, setHideDrawings] = usePersistentState("hideDrawings", false);

  const drawingsRef = useRef<Drawing[]>(history.drawings);
  drawingsRef.current = history.drawings;
  const lockDrawingsRef = useRef(lockDrawings);
  lockDrawingsRef.current = lockDrawings;

  const selectedDrawing =
    selectedDrawingRaw && history.drawings.some((d) => d.id === selectedDrawingRaw)
      ? selectedDrawingRaw
      : null;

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
    if (lockDrawingsRef.current) return;
    setHistory((h) => {
      if (!h.drawings.length) return h;
      const kept = h.drawings.filter((d) => d.locked);
      if (kept.length === h.drawings.length) return h;
      return {
        drawings: snapshotDrawings(kept),
        undo: [...h.undo.slice(-(DRAWING_UNDO_MAX - 1)), snapshotDrawings(h.drawings)],
        redo: [],
      };
    });
  }, []);

  const removeDrawing = useCallback(
    (id: string) => {
      if (lockDrawingsRef.current) return;
      const target = drawingsRef.current.find((d) => d.id === id);
      if (!target || target.locked) return;
      commitDrawings((current) => {
        const next = current.filter((d) => d.id !== id || d.locked);
        return next.length === current.length ? current : next;
      });
      setSelectedDrawing((sel) => (sel === id ? null : sel));
    },
    [commitDrawings],
  );

  const removeDrawings = useCallback(
    (ids: readonly string[]) => {
      if (lockDrawingsRef.current || !ids.length) return;
      const selectedIds = [...ids];
      commitDrawings((current) => deleteObjectTreeDrawings(current, selectedIds));
      const removed = new Set(
        deletableObjectTreeIds(drawingsRef.current, selectedIds, lockDrawingsRef.current),
      );
      setSelectedDrawing((sel) => (sel && removed.has(sel) ? null : sel));
    },
    [commitDrawings],
  );

  const updateDrawing = useCallback(
    (id: string, patch: Partial<Drawing>) => {
      const allowWhenLocked = isUnlockOrVisibilityOnlyPatch(patch);
      if (lockDrawingsRef.current && !allowWhenLocked) return;
      commitDrawings((current) => {
        let matched = false;
        const next = current.map((d) => {
          if (d.id !== id) return d;
          if (d.locked && !allowWhenLocked) return d;
          matched = true;
          return { ...d, ...patch };
        });
        return matched ? next : current;
      });
    },
    [commitDrawings],
  );

  // Fetched tweet content is metadata, so enrich history without adding an undo step.
  const enrichTweet = useCallback((tweetId: string, content: TweetContent) => {
    setHistory((h) => {
      const apply = (list: Drawing[]): Drawing[] => {
        let changed = false;
        const next = list.map((d) => {
          if (d.kind !== "tweet" || d.tweet?.id !== tweetId || d.tweet.content) return d;
          changed = true;
          const text = content.text || content.media?.join(", ") || "Tweet";
          return {
            ...d,
            text,
            tweet: { ...d.tweet, text, content },
          };
        });
        return changed ? next : list;
      };
      const drawings = apply(h.drawings);
      const undo = h.undo.map(apply);
      const redo = h.redo.map(apply);
      if (
        drawings === h.drawings &&
        undo.every((list, i) => list === h.undo[i]) &&
        redo.every((list, i) => list === h.redo[i])
      ) return h;
      return { drawings, undo, redo };
    });
  }, []);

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
            undo: stacks.undo.slice(-DRAWING_UNDO_MAX),
            redo: [],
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
        undo: res.stacks.undo.slice(-DRAWING_UNDO_MAX),
        redo: res.stacks.redo.slice(-DRAWING_UNDO_MAX),
      };
    });
  }, []);

  const redoDraw = useCallback(() => {
    setHistory((h) => {
      const res = redoDrawing({ undo: h.undo, redo: h.redo }, h.drawings);
      if (!res) return h;
      return {
        drawings: res.current,
        undo: res.stacks.undo.slice(-DRAWING_UNDO_MAX),
        redo: res.stacks.redo.slice(-DRAWING_UNDO_MAX),
      };
    });
  }, []);

  const applyDrawingTemplate = useCallback(
    (tpl: DrawingTemplate) => {
      setPlacementColor(tpl.color);
      void import("../lib/drawingTemplates").then((m) =>
        setTool(m.toolIdForDrawingKind(tpl.kind) as DrawToolId),
      );
    },
    [setTool],
  );

  const exportDrawingsClipboard = useCallback(async () => {
    const { copyDrawingsToClipboard } = await import("../lib/drawingClipboard");
    await copyDrawingsToClipboard(drawingsRef.current);
  }, []);

  const importDrawingsClipboard = useCallback(async () => {
    const { pasteDrawingsFromClipboard, remappedDrawingPaste } = await import(
      "../lib/drawingClipboard"
    );
    const incoming = await pasteDrawingsFromClipboard();
    if (!incoming.length) return 0;
    let added = 0;
    commitDrawings((current) => {
      const ids = new Set(current.map((d) => d.id));
      const next = remappedDrawingPaste(incoming, ids);
      added = next.length;
      if (!next.length) return current;
      return [...current, ...next];
    });
    return added;
  }, [commitDrawings]);

  const toggleDrawingHidden = useCallback(
    (id: string) => {
      commitDrawings((current) => {
        let changed = false;
        const next = current.map((d) => {
          if (d.id !== id) return d;
          changed = true;
          return { ...d, hidden: !d.hidden };
        });
        return changed ? next : current;
      });
    },
    [commitDrawings],
  );

  const toggleDrawingLocked = useCallback(
    (id: string) => {
      commitDrawings((current) => {
        let changed = false;
        const next = current.map((d) => {
          if (d.id !== id) return d;
          changed = true;
          return { ...d, locked: !d.locked };
        });
        return changed ? next : current;
      });
    },
    [commitDrawings],
  );

  const setDrawingKindHidden = useCallback(
    (kind: DrawingKind, hidden: boolean) => {
      commitDrawings((current) => {
        let changed = false;
        const next = current.map((d) => {
          if (d.kind !== kind || Boolean(d.hidden) === hidden) return d;
          changed = true;
          return { ...d, hidden };
        });
        return changed ? next : current;
      });
    },
    [commitDrawings],
  );

  const setDrawingKindLocked = useCallback(
    (kind: DrawingKind, locked: boolean) => {
      commitDrawings((current) => {
        let changed = false;
        const next = current.map((d) => {
          if (d.kind !== kind || Boolean(d.locked) === locked) return d;
          changed = true;
          return { ...d, locked };
        });
        return changed ? next : current;
      });
    },
    [commitDrawings],
  );

  const setAllDrawingsLocked = useCallback(
    (locked: boolean) => {
      setLockDrawings(locked);
      commitDrawings((current) => {
        if (!current.length || current.every((d) => Boolean(d.locked) === locked)) {
          return current;
        }
        return current.map((d) => ({ ...d, locked }));
      });
    },
    [commitDrawings],
  );

  return {
    drawings: history.drawings,
    addDrawing,
    clearDrawings,
    removeDrawing,
    removeDrawings,
    replaceDrawings,
    updateDrawing,
    enrichTweet,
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
