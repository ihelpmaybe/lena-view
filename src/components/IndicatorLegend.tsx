import { useEffect, useRef, useState } from "react";
import type { ActiveIndicator, MagnetMode, OhlcReadout } from "../chart/types";
import { indicatorParams, paramLabel, paramValue } from "../lib/indicatorMeta";
import { hasIndicatorParams, IndicatorParamFields } from "./IndicatorParamFields";
import { symbolColor } from "../lib/symbolColor";
import { LegendOhlc } from "./LegendOhlc";

type Props = {
  symbol: string;
  interval: string;
  compareSymbols?: string[];
  live?: boolean;
  ohlc?: OhlcReadout;
  indicators: ActiveIndicator[];
  onRemove: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onUpdate: (
    id: string,
    patch: Partial<
      Pick<ActiveIndicator, "period" | "period2" | "signalPeriod" | "stdDev" | "visible" | "source">
    >,
  ) => void;
  onReorder?: (fromId: string, toId: string) => void;
  magnet?: MagnetMode;
  onRemoveCompare?: (symbol: string) => void;
  onReorderCompare?: (fromSym: string, toSym: string) => void;
};

function legendDisplayLabel(ind: ActiveIndicator): string {
  const period = ind.period;
  if (period && !/\d/.test(ind.name)) {
    return `${ind.name} (${period})`;
  }
  return ind.name;
}

function legendParamHint(ind: ActiveIndicator): string | null {
  const params = indicatorParams(ind.name);
  if (params.length <= 1) return null;
  return params.map((p) => `${paramLabel(ind.name, p)} ${paramValue(ind, p)}`).join(" · ");
}

export function IndicatorLegend({
  symbol,
  interval,
  compareSymbols = [],
  live,
  ohlc,
  indicators,
  onRemove,
  onToggleVisible,
  onUpdate,
  onReorder,
  magnet,
  onRemoveCompare,
  onReorderCompare,
}: Props) {
  const [editId, setEditId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const [dragCompare, setDragCompare] = useState<string | null>(null);
  const [dropCompare, setDropCompare] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const activeEditId = editId && indicators.some((i) => i.id === editId) ? editId : null;

  useEffect(() => {
    if (!activeEditId) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t)) setEditId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setEditId(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [activeEditId]);

  const finishDrag = () => {
    setDragId(null);
    setDropId(null);
  };

  const tryReorder = (targetId: string) => {
    if (!dragId || dragId === targetId) {
      finishDrag();
      return;
    }
    const hasBoth =
      indicators.some((i) => i.id === dragId) && indicators.some((i) => i.id === targetId);
    if (hasBoth) onReorder?.(dragId, targetId);
    finishDrag();
  };

  const finishCompareDrag = () => {
    setDragCompare(null);
    setDropCompare(null);
  };

  const tryReorderCompare = (targetSym: string) => {
    if (!dragCompare || dragCompare === targetSym) {
      finishCompareDrag();
      return;
    }
    if (compareSymbols.includes(dragCompare) && compareSymbols.includes(targetSym)) {
      onReorderCompare?.(dragCompare, targetSym);
    }
    finishCompareDrag();
  };

  const magnetLabel =
    magnet === "strong"
      ? "Magnet strong"
      : magnet === "weak"
        ? "Magnet weak"
        : magnet === "off"
          ? "Magnet off"
          : null;

  return (
    <div className="legend" ref={rootRef}>
      <div className="legend-row legend-row-main">
        <span className="sym">
          {symbol} · {interval}
        </span>
        {ohlc && <LegendOhlc ohlc={ohlc} className="chip" />}
        {magnetLabel && <span className="magnet-chip">{magnetLabel}</span>}
        {live && <span className="live-tag">LIVE</span>}
      </div>

      {compareSymbols.map((sym) => {
        const cmpIdx = compareSymbols.indexOf(sym);
        const isDragging = dragCompare === sym;
        const isDrop =
          dropCompare === sym && dragCompare != null && dragCompare !== sym;
        return (
          <div
            key={sym}
            className={`legend-ind legend-compare${isDragging ? " is-dragging" : ""}${isDrop ? " is-drop-target" : ""}`}
            onDragOver={(e) => {
              if (!dragCompare || dragCompare === sym) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setDropCompare(sym);
            }}
            onDragLeave={(e) => {
              if (
                dropCompare === sym &&
                !e.currentTarget.contains(e.relatedTarget as Node | null)
              ) {
                setDropCompare(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              tryReorderCompare(sym);
            }}
          >
            {onReorderCompare && (
              <button
                type="button"
                className="legend-drag"
                title="Drag or use Up/Down arrows to reorder compare"
                aria-label={`Reorder compare symbol ${sym}`}
                draggable
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" && cmpIdx > 0) {
                    e.preventDefault();
                    onReorderCompare(sym, compareSymbols[cmpIdx - 1]!);
                  } else if (e.key === "ArrowDown" && cmpIdx < compareSymbols.length - 1) {
                    e.preventDefault();
                    onReorderCompare(sym, compareSymbols[cmpIdx + 1]!);
                  }
                }}
                onDragStart={(e) => {
                  setDragCompare(sym);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", sym);
                }}
                onDragEnd={finishCompareDrag}
              >
                ⋮⋮
              </button>
            )}
            <span
              className="legend-swatch"
              style={{ background: symbolColor(sym, "compare") }}
              aria-hidden
            />
            <span className="legend-name">{sym}</span>
            <span className="legend-compare-tag">compare</span>
            {onRemoveCompare && (
              <button
                type="button"
                className="legend-x"
                title="Remove compare"
                aria-label={`Remove compare symbol ${sym}`}
                onClick={() => onRemoveCompare(sym)}
              >
                ×
              </button>
            )}
          </div>
        );
      })}

      {indicators.map((ind) => {
        const idx = indicators.indexOf(ind);
        const hidden = ind.visible === false;
        const label = legendDisplayLabel(ind);
        const paramHint = legendParamHint(ind);
        const isEditing = activeEditId === ind.id;
        const isDragging = dragId === ind.id;
        const isDrop = dropId === ind.id && dragId != null && dragId !== ind.id;
        return (
          <div key={ind.id} className="legend-ind-wrap">
            <div
              className={`legend-ind${hidden ? " is-hidden" : ""}${isEditing ? " is-editing" : ""}${isDragging ? " is-dragging" : ""}${isDrop ? " is-drop-target" : ""}`}
              onDragOver={(e) => {
                if (!dragId || dragId === ind.id) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDropId(ind.id);
              }}
              onDragLeave={(e) => {
                if (
                  dropId === ind.id &&
                  !e.currentTarget.contains(e.relatedTarget as Node | null)
                ) {
                  setDropId(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                tryReorder(ind.id);
              }}
            >
              {onReorder && (
                <button
                  type="button"
                  className="legend-drag"
                  title="Drag or use Up/Down arrows to reorder"
                  aria-label={`Reorder indicator ${label}`}
                  draggable
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" && idx > 0) {
                      e.preventDefault();
                      onReorder(ind.id, indicators[idx - 1]!.id);
                    } else if (e.key === "ArrowDown" && idx < indicators.length - 1) {
                      e.preventDefault();
                      onReorder(ind.id, indicators[idx + 1]!.id);
                    }
                  }}
                  onDragStart={(e) => {
                    setEditId(null);
                    setDragId(ind.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", ind.id);
                  }}
                  onDragEnd={finishDrag}
                >
                  ⋮⋮
                </button>
              )}
              <button
                type="button"
                className="legend-eye"
                title={hidden ? "Show" : "Hide"}
                aria-label={`${hidden ? "Show" : "Hide"} ${label}`}
                aria-pressed={!hidden}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisible(ind.id);
                }}
              >
                {hidden ? "○" : "●"}
              </button>
              <span className="legend-name" title={paramHint ?? ind.name}>
                {label}
              </span>
              {hasIndicatorParams(ind.name) && (
                <button
                  type="button"
                  className="legend-gear"
                  title="Settings"
                  aria-label={`${label} settings`}
                  aria-expanded={isEditing}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditId((id) => (id === ind.id ? null : ind.id));
                  }}
                >
                  ⚙
                </button>
              )}
              <button
                type="button"
                className="legend-x"
                title="Remove"
                aria-label={`Remove ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(ind.id);
                  if (editId === ind.id) setEditId(null);
                }}
              >
                ×
              </button>
            </div>

            {isEditing && (
              <div
                className="legend-settings legend-settings-popover"
                role="dialog"
                aria-label={`${ind.name} settings`}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className="legend-settings-title">{ind.name}</div>
                <IndicatorParamFields ind={ind} onUpdate={onUpdate} />
                <div className="legend-settings-actions">
                  <button
                    type="button"
                    className="hdr-btn"
                    onClick={() => onToggleVisible(ind.id)}
                  >
                    {hidden ? "Show" : "Hide"}
                  </button>
                  <button
                    type="button"
                    className="hdr-btn"
                    onClick={() => {
                      onRemove(ind.id);
                      setEditId(null);
                    }}
                  >
                    Remove
                  </button>
                  <button type="button" className="hdr-btn primary" onClick={() => setEditId(null)}>
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
