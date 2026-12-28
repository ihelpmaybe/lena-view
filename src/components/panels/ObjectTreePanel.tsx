import { usePersistentState } from "../../hooks/usePersistentState";
﻿import { DrawingPropertiesPanel } from "../DrawingPropertiesPanel";
import { useEffect, useMemo, useRef, useState } from "react";
import { drawingLabel } from "../../lib/drawings";
import { formatTweetTimeUTC, tweetTime } from "../../lib/tweetTimeline";
import type { DrawingKind } from "../../chart/types";
import {
  listDrawingTemplates,
  removeDrawingTemplate,
  templateFromDrawing,
} from "../../lib/drawingTemplates";
import { safeStorageRead, safeStorageWrite } from "../../hooks/deskTypes";
import type { DeskState } from "../../hooks/useDeskState";
import { ObjectTreeDrawingExtras } from "./ObjectTreeDrawingExtras";
import { deletableObjectTreeIds, selectObjectTreeRows } from "../../lib/objectTreeSelection";

type Props = { desk: DeskState };

export function ObjectTreePanel({ desk }: Props) {
  const [filter, setFilter] = usePersistentState("ObjectTreePanel.filter", "");
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const selectionAnchorRef = useRef<string | null>(null);
  const [kindFilter, setKindFilter] = usePersistentState<DrawingKind | "all">("ObjectTreePanel.kindFilter", "all");
  const [clipNote, setClipNote] = useState<string | null>(null);
  const clipTimerRef = useRef<number | null>(null);
  const [templates, setTemplates] = useState(() =>
    safeStorageRead(() => listDrawingTemplates(), []),
  );

  useEffect(() => {
    return () => {
      if (clipTimerRef.current != null) window.clearTimeout(clipTimerRef.current);
    };
  }, []);

  const flashClip = (msg: string) => {
    setClipNote(msg);
    if (clipTimerRef.current != null) window.clearTimeout(clipTimerRef.current);
    clipTimerRef.current = window.setTimeout(() => {
      clipTimerRef.current = null;
      setClipNote(null);
    }, 3000);
  };

  const drawingKinds = useMemo(() => {
    const kinds = new Set(desk.drawings.map((d) => d.kind));
    return [...kinds].sort();
  }, [desk.drawings]);

  const effectiveKindFilter: DrawingKind | "all" =
    kindFilter !== "all" && drawingKinds.includes(kindFilter) ? kindFilter : "all";

  const filteredDrawings = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return desk.drawings.filter((d) => {
      if (effectiveKindFilter !== "all" && d.kind !== effectiveKindFilter) return false;
      if (!q) return true;
      const label = drawingLabel(d.kind, d.text).toLowerCase();
      return label.includes(q) || d.kind.includes(q);
    });
  }, [desk.drawings, filter, effectiveKindFilter]);

  const selected = desk.drawings.find((d) => d.id === desk.selectedDrawing);
  const selectedLocked = Boolean(selected && (desk.lockDrawings || selected.locked));
  const hasUnlockedDrawings =
    !desk.lockDrawings && desk.drawings.some((d) => !d.locked);
  const hasLockedState = desk.lockDrawings || desk.drawings.some((d) => d.locked);

  const filteredIds = filteredDrawings.map((d) => d.id);
  const checkedSet = new Set(checkedIds);
  // Only act on rows currently shown by the filters.
  const visibleChecked = filteredIds.filter((id) => checkedSet.has(id));
  const deletableChecked = deletableObjectTreeIds(desk.drawings, visibleChecked, desk.lockDrawings);
  const allVisibleChecked =
    filteredIds.length > 0 && visibleChecked.length === filteredIds.length;

  const toggleChecked = (id: string, checked: boolean, range = false) => {
    const existing = new Set(desk.drawings.map((d) => d.id));
    setCheckedIds((prev) =>
      selectObjectTreeRows(
        prev.filter((item) => existing.has(item)),
        filteredIds,
        id,
        checked,
        range ? selectionAnchorRef.current : null,
      ),
    );
    selectionAnchorRef.current = id;
  };

  const deleteChecked = () => {
    if (!deletableChecked.length) return;
    desk.removeDrawings(deletableChecked);
    const removed = new Set(deletableChecked);
    setCheckedIds((prev) => prev.filter((id) => !removed.has(id)));
    selectionAnchorRef.current = null;
  };

  const refreshTemplates = () =>
    setTemplates(safeStorageRead(() => listDrawingTemplates(), []));

  return (
    <div className="object-tree">
      <div className="watch-head">
        <span>Sources & drawings</span>
        <span className="tree-head-actions">
          <button
            type="button"
            className="hdr-btn"
            disabled={!desk.drawings.length && desk.lockDrawings}
            onClick={() => desk.setAllDrawingsLocked(true)}
          >
            Lock all
          </button>
          <button
            type="button"
            className="hdr-btn"
            disabled={!hasLockedState}
            onClick={() => desk.setAllDrawingsLocked(false)}
          >
            Unlock all
          </button>
          <button
            type="button"
            className="hdr-btn"
            disabled={!hasUnlockedDrawings}
            title={hasUnlockedDrawings ? "Clear unlocked drawings" : "No unlocked drawings to clear"}
            onClick={() => desk.clearDrawings()}
          >
            Clear
          </button>
        </span>
      </div>

      <div className="tree-toolbar">
        <input
          type="search"
          className="tree-filter"
          placeholder="Filter drawings…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Filter drawings"
        />
        <select
          className="tree-kind-filter"
          value={effectiveKindFilter}
          onChange={(e) => setKindFilter(e.target.value as DrawingKind | "all")}
          aria-label="Filter by kind"
        >
          <option value="all">All kinds</option>
          {drawingKinds.map((k) => (
            <option key={k} value={k}>
              {drawingLabel(k)}
            </option>
          ))}
        </select>
      </div>

      {effectiveKindFilter !== "all" && (
        <div className="tree-kind-actions">
          <button
            type="button"
            className="hdr-btn"
            onClick={() => desk.setDrawingKindHidden(effectiveKindFilter, true)}
          >
            Hide all
          </button>
          <button
            type="button"
            className="hdr-btn"
            onClick={() => desk.setDrawingKindHidden(effectiveKindFilter, false)}
          >
            Show all
          </button>
          <button
            type="button"
            className="hdr-btn"
            onClick={() => desk.setDrawingKindLocked(effectiveKindFilter, true)}
          >
            Lock all
          </button>
          <button
            type="button"
            className="hdr-btn"
            onClick={() => desk.setDrawingKindLocked(effectiveKindFilter, false)}
          >
            Unlock all
          </button>
        </div>
      )}

      <div className="tree-template-row">
        <select
          className="tree-kind-filter"
          value=""
          onChange={(e) => {
            const tpl = templates.find((t) => t.id === e.target.value);
            if (tpl) desk.applyDrawingTemplate(tpl);
          }}
          aria-label="Apply drawing template"
        >
          <option value="">Templates…</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="hdr-btn"
          disabled={!selected}
          title={selected ? "Save selected drawing as template" : "Select a drawing first"}
          onClick={() => {
            if (!selected) return;
            safeStorageWrite(() => {
              templateFromDrawing(selected);
            });
            refreshTemplates();
          }}
        >
          Save tpl
        </button>
        {templates.length > 0 && (
          <button
            type="button"
            className="hdr-btn"
            title="Remove last template"
            onClick={() => {
              const last = templates[templates.length - 1];
              if (last) {
                safeStorageWrite(() => {
                  removeDrawingTemplate(last.id);
                });
                refreshTemplates();
              }
            }}
          >
            Del tpl
          </button>
        )}
        <button
          type="button"
          className="hdr-btn"
          disabled={!desk.drawings.length}
          title="Copy drawings JSON to clipboard"
          onClick={() => {
            void desk
              .exportDrawingsClipboard()
              .then(() => flashClip(`Copied ${desk.drawings.length} drawing(s).`))
              .catch((e: unknown) =>
                flashClip(e instanceof Error ? e.message : "Clipboard copy failed."),
              );
          }}
        >
          Copy JSON
        </button>
        <button
          type="button"
          className="hdr-btn"
          title="Paste drawings JSON from clipboard"
          onClick={() => {
            void desk
              .importDrawingsClipboard()
              .then((count) =>
                flashClip(count ? `Pasted ${count} drawing(s).` : "No drawings found in clipboard."),
              )
              .catch((e: unknown) =>
                flashClip(e instanceof Error ? e.message : "Clipboard paste failed."),
              );
          }}
        >
          Paste JSON
        </button>
      </div>
      {clipNote && (
        <div role="status" aria-live="polite" style={{ fontSize: 11, color: "var(--lena-muted)" }}>
          {clipNote}
        </div>
      )}

      {selected && <DrawingPropertiesPanel desk={desk} drawing={selected} />}

      <div className="tree-group">
        <div className="tree-label">{desk.symbol.symbol}</div>
        {!desk.indicators.length && <div className="tree-empty">No indicators active</div>}
        {desk.indicators.map((ind) => (
          <div key={ind.id} className={`tree-row${ind.visible === false ? " dim" : ""}`}>
            <button
              type="button"
              className="tree-eye"
              title={ind.visible === false ? "Show" : "Hide"}
              aria-label={ind.visible === false ? `Show ${ind.name}` : `Hide ${ind.name}`}
              onClick={() => desk.toggleIndicatorVisible(ind.id)}
            >
              {ind.visible === false ? "○" : "●"}
            </button>
            <span>{ind.name}</span>
            <button
              type="button"
              title={`Remove ${ind.name}`}
              aria-label={`Remove ${ind.name}`}
              onClick={() => desk.removeIndicator(ind.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      {selected && (
        <ObjectTreeDrawingExtras desk={desk} selected={selected} locked={selectedLocked} />
      )}

      <div
        className="tree-group"
        onKeyDown={(e) => {
          if ((e.key !== "Delete" && e.key !== "Backspace") || !visibleChecked.length) return;
          const target = e.target as HTMLElement;
          if (
            target instanceof HTMLInputElement &&
            target.type !== "checkbox"
          ) return;
          e.preventDefault();
          e.stopPropagation();
          deleteChecked();
        }}
      >
        <div className="tree-label">
          Drawings ({filteredDrawings.length}/{desk.drawings.length})
        </div>
        {filteredDrawings.length > 0 && (
          <div
            className="tree-multi-actions"
            style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, padding: "4px 0" }}
          >
            <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11 }}>
              <input
                type="checkbox"
                aria-label="Select all shown drawings"
                checked={allVisibleChecked}
                ref={(el) => {
                  if (el) el.indeterminate = visibleChecked.length > 0 && !allVisibleChecked;
                }}
                onChange={(e) => {
                  const checked = e.target.checked;
                  const shown = new Set(filteredIds);
                  setCheckedIds((prev) => {
                    const rest = prev.filter(
                      (id) => !shown.has(id) && desk.drawings.some((d) => d.id === id),
                    );
                    return checked ? [...rest, ...filteredIds] : rest;
                  });
                  selectionAnchorRef.current = null;
                }}
              />
              {visibleChecked.length ? `${visibleChecked.length} selected` : "Select all shown"}
            </label>
            {visibleChecked.length > 0 && (
              <>
                <button
                  type="button"
                  className="hdr-btn"
                  disabled={!deletableChecked.length}
                  title={
                    deletableChecked.length < visibleChecked.length
                      ? "Delete selected unlocked drawings; locked drawings are kept"
                      : "Delete selected drawings"
                  }
                  onClick={deleteChecked}
                >
                  Delete selected ({deletableChecked.length})
                </button>
                <button
                  type="button"
                  className="hdr-btn"
                  onClick={() => {
                    setCheckedIds([]);
                    selectionAnchorRef.current = null;
                  }}
                >
                  Clear selection
                </button>
              </>
            )}
          </div>
        )}
        {!filteredDrawings.length && (
          <div className="tree-empty">
            {desk.drawings.length ? "No drawings match filter" : "No drawings on this chart"}
          </div>
        )}
        {filteredDrawings.map((d) => {
          const isLocked = desk.lockDrawings || Boolean(d.locked);
          const label = drawingLabel(d.kind, d.text);
          return (
            <div
              key={d.id}
              className={`tree-row${desk.selectedDrawing === d.id || checkedSet.has(d.id) ? " active" : ""}${d.hidden ? " dim" : ""}${d.locked ? " is-locked" : ""}`}
              onClick={(e) => {
                if (e.shiftKey || e.ctrlKey || e.metaKey) {
                  toggleChecked(d.id, e.shiftKey ? true : !checkedSet.has(d.id), e.shiftKey);
                  return;
                }
                desk.setSelectedDrawing(d.id);
              }}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  desk.setSelectedDrawing(d.id);
                } else if (e.key === "Delete" && !isLocked) {
                  e.preventDefault();
                  desk.removeDrawing(d.id);
                }
              }}
              role="button"
              tabIndex={0}
            >
              <input
                type="checkbox"
                className="tree-select"
                aria-label={`Select ${label} @ ${d.tweet
                  ? formatTweetTimeUTC(tweetTime(d))
                  : Number.isFinite(d.a?.price) ? d.a.price.toPrecision(4) : "—"}`}
                checked={checkedSet.has(d.id)}
                onChange={() => {}}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleChecked(d.id, e.currentTarget.checked, e.shiftKey);
                }}
              />
              <button
                type="button"
                className="tree-eye"
                title={d.hidden ? "Show" : "Hide"}
                aria-label={d.hidden ? `Show ${label}` : `Hide ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  desk.toggleDrawingHidden(d.id);
                }}
              >
                {d.hidden ? "○" : "●"}
              </button>
              <button
                type="button"
                className="tree-lock"
                title={d.locked ? "Unlock" : "Lock"}
                aria-label={d.locked ? `Unlock ${label}` : `Lock ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  desk.toggleDrawingLocked(d.id);
                }}
              >
                {d.locked ? "L" : "l"}
              </button>
              <span className="tree-drawing-label">
                {label} @ {d.tweet
                  ? formatTweetTimeUTC(tweetTime(d))
                  : Number.isFinite(d.a?.price) ? d.a.price.toPrecision(4) : "—"}
              </span>
              <button
                type="button"
                disabled={isLocked}
                title={isLocked ? "Unlock drawing to remove" : `Remove ${label}`}
                aria-label={isLocked ? `Locked ${label}` : `Remove ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isLocked) desk.removeDrawing(d.id);
                }}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
