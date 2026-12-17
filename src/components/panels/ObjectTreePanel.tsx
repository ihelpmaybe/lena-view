import { DrawingPropertiesPanel } from "../DrawingPropertiesPanel";
import { useMemo, useState } from "react";
import { drawingLabel } from "../../lib/drawings";
import type { DrawingKind } from "../../chart/types";
import {
  listDrawingTemplates,
  removeDrawingTemplate,
  templateFromDrawing,
} from "../../lib/drawingTemplates";
import {
  clampPositionR,
  encodePositionMeta,
  parsePositionMeta,
  POSITION_R_MAX,
  POSITION_R_MIN,
} from "../../lib/positionTools";
import {
  clampStrokeOpacity,
  clampStrokeWidth,
  encodeFreehandStroke,
  parseFreehandStroke,
} from "../../lib/freehandStroke";
import { safeStorageRead, safeStorageWrite } from "../../hooks/deskTypes";
import type { DeskState } from "../../hooks/useDeskState";

type Props = { desk: DeskState };

export function ObjectTreePanel({ desk }: Props) {
  const [filter, setFilter] = useState("");
  const [kindFilter, setKindFilter] = useState<DrawingKind | "all">("all");
  const [templates, setTemplates] = useState(() =>
    safeStorageRead(() => listDrawingTemplates(), []),
  );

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

  const refreshTemplates = () =>
    setTemplates(safeStorageRead(() => listDrawingTemplates(), []));

  return (
    <div className="object-tree">
      <div className="watch-head">
        <span>Sources & drawings</span>
        <span className="tree-head-actions">
          <button type="button" className="hdr-btn" onClick={() => desk.setAllDrawingsLocked(true)}>
            Lock all
          </button>
          <button type="button" className="hdr-btn" onClick={() => desk.setAllDrawingsLocked(false)}>
            Unlock all
          </button>
          <button type="button" className="hdr-btn" onClick={() => desk.clearDrawings()}>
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
          onClick={() => void desk.exportDrawingsClipboard().catch(() => undefined)}
        >
          Copy JSON
        </button>
        <button
          type="button"
          className="hdr-btn"
          title="Paste drawings JSON from clipboard"
          onClick={() => void desk.importDrawingsClipboard().catch(() => undefined)}
        >
          Paste JSON
        </button>
      </div>

      {selected && <DrawingPropertiesPanel desk={desk} drawing={selected} />}

      <div className="tree-group">
        <div className="tree-label">{desk.symbol.symbol}</div>
        {desk.indicators.map((ind) => (
          <div key={ind.id} className={`tree-row${ind.visible === false ? " dim" : ""}`}>
            <button
              type="button"
              className="tree-eye"
              title={ind.visible === false ? "Show" : "Hide"}
              onClick={() => desk.toggleIndicatorVisible(ind.id)}
            >
              {ind.visible === false ? "○" : "●"}
            </button>
            <span>{ind.name}</span>
            <button type="button" title="Remove" onClick={() => desk.removeIndicator(ind.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
      {selected && (selected.kind === "long" || selected.kind === "short") && (
        <div className="tree-group">
          <div className="tree-label">Risk / reward</div>
          <label className="tree-row" style={{ gap: 8 }}>
            <span className="tree-drawing-label">R multiple</span>
            <input
              type="number"
              className="tree-filter"
              style={{ width: 72 }}
              min={POSITION_R_MIN}
              max={POSITION_R_MAX}
              step={0.25}
              value={parsePositionMeta(selected.text).r}
              aria-label="Position R multiple"
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) return;
                const val = Number(raw);
                if (!Number.isFinite(val)) return;
                const meta = parsePositionMeta(selected.text);
                const next = encodePositionMeta({
                  ...meta,
                  r: clampPositionR(val),
                });
                desk.updateDrawing(selected.id, { text: next });
              }}
            />
          </label>
        </div>
      )}

      {selected && selected.kind === "highlight" && (
        <div className="tree-group">
          <div className="tree-label">Stroke</div>
          {(() => {
            const stroke = parseFreehandStroke(selected.text);
            const patch = (width: number, opacity: number) => {
              desk.updateDrawing(selected.id, {
                text: encodeFreehandStroke({
                  kind: stroke.kind,
                  width,
                  opacity,
                }),
              });
            };
            return (
              <>
                <label className="tree-row" style={{ gap: 8 }}>
                  <span className="tree-drawing-label">Width</span>
                  <input
                    type="number"
                    className="tree-filter"
                    style={{ width: 72 }}
                    min={1}
                    max={48}
                    step={0.5}
                    value={stroke.width}
                    aria-label="Brush stroke width"
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) return;
                      const val = Number(raw);
                      if (!Number.isFinite(val)) return;
                      patch(clampStrokeWidth(val), stroke.opacity);
                    }}
                  />
                </label>
                <label className="tree-row" style={{ gap: 8 }}>
                  <span className="tree-drawing-label">Opacity</span>
                  <input
                    type="number"
                    className="tree-filter"
                    style={{ width: 72 }}
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={stroke.opacity}
                    aria-label="Brush stroke opacity"
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) return;
                      const val = Number(raw);
                      if (!Number.isFinite(val)) return;
                      patch(stroke.width, clampStrokeOpacity(val));
                    }}
                  />
                </label>
              </>
            );
          })()}
        </div>
      )}

      <div className="tree-group">
        <div className="tree-label">
          Drawings ({filteredDrawings.length}/{desk.drawings.length})
        </div>
        {!filteredDrawings.length && (
          <div className="tree-empty">
            {desk.drawings.length ? "No drawings match filter" : "No drawings on this chart"}
          </div>
        )}
        {filteredDrawings.map((d) => (
          <div
            key={d.id}
            className={`tree-row${desk.selectedDrawing === d.id ? " active" : ""}${d.hidden ? " dim" : ""}${d.locked ? " is-locked" : ""}`}
            onClick={() => desk.setSelectedDrawing(d.id)}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                desk.setSelectedDrawing(d.id);
              } else if (e.key === "Delete") {
                e.preventDefault();
                desk.removeDrawing(d.id);
              }
            }}
            role="button"
            tabIndex={0}
          >
            <button
              type="button"
              className="tree-eye"
              title={d.hidden ? "Show" : "Hide"}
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
              onClick={(e) => {
                e.stopPropagation();
                desk.toggleDrawingLocked(d.id);
              }}
            >
              {d.locked ? "L" : "l"}
            </button>
            <span className="tree-drawing-label">
              {drawingLabel(d.kind, d.text)} @{" "}
              {Number.isFinite(d.a?.price) ? d.a.price.toPrecision(4) : "—"}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                desk.removeDrawing(d.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
