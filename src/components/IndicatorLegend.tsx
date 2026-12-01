import { useEffect, useRef, useState } from "react";
import type { ActiveIndicator, OhlcReadout } from "../chart/types";
import { canTunePeriod } from "../lib/indicatorMeta";
import { LegendOhlc } from "./LegendOhlc";

type Props = {
  symbol: string;
  interval: string;
  live?: boolean;
  ohlc?: OhlcReadout;
  indicators: ActiveIndicator[];
  onRemove: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onUpdate: (
    id: string,
    patch: Partial<Pick<ActiveIndicator, "period" | "stdDev" | "visible">>,
  ) => void;
};

export function IndicatorLegend({
  symbol,
  interval,
  live,
  ohlc,
  indicators,
  onRemove,
  onToggleVisible,
  onUpdate,
}: Props) {
  const [editId, setEditId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!editId) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setEditId(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [editId]);

  const editing = indicators.find((i) => i.id === editId) ?? null;

  return (
    <div className="legend" ref={rootRef}>
      <div className="legend-row">
        <span className="sym">
          {symbol} · {interval}
        </span>
        {ohlc && <LegendOhlc ohlc={ohlc} />}
        {live && <span className="live-tag">LIVE</span>}
      </div>

      {indicators.map((ind) => {
        const hidden = ind.visible === false;
        const period = ind.period;
        const label =
          period && !/\d/.test(ind.name) ? `${ind.name} (${period})` : ind.name;
        return (
          <div
            key={ind.id}
            className={`legend-ind${hidden ? " is-hidden" : ""}${editId === ind.id ? " is-editing" : ""}`}
          >
            <button
              type="button"
              className="legend-eye"
              title={hidden ? "Show" : "Hide"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisible(ind.id);
              }}
            >
              {hidden ? "○" : "●"}
            </button>
            <span className="legend-name" title={ind.name}>
              {label}
            </span>
            {canTunePeriod(ind.name) && (
              <button
                type="button"
                className="legend-gear"
                title="Settings"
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
              onClick={(e) => {
                e.stopPropagation();
                onRemove(ind.id);
                if (editId === ind.id) setEditId(null);
              }}
            >
              ×
            </button>
          </div>
        );
      })}

      {editing && (
        <div className="legend-settings" role="dialog" aria-label={`${editing.name} settings`}>
          <div className="legend-settings-title">{editing.name}</div>
          {canTunePeriod(editing.name) && (
            <label className="legend-field">
              <span>Period</span>
              <input
                type="number"
                min={1}
                max={500}
                value={editing.period ?? 14}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(500, Number(e.target.value) || 1));
                  onUpdate(editing.id, { period: n });
                }}
              />
            </label>
          )}
          {/bollinger/i.test(editing.name) && (
            <label className="legend-field">
              <span>StdDev</span>
              <input
                type="number"
                min={0.5}
                max={5}
                step={0.1}
                value={editing.stdDev ?? 2}
                onChange={(e) => {
                  const n = Math.max(0.5, Math.min(5, Number(e.target.value) || 2));
                  onUpdate(editing.id, { stdDev: n });
                }}
              />
            </label>
          )}
          <div className="legend-settings-actions">
            <button
              type="button"
              className="hdr-btn"
              onClick={() => onToggleVisible(editing.id)}
            >
              {editing.visible === false ? "Show" : "Hide"}
            </button>
            <button
              type="button"
              className="hdr-btn"
              onClick={() => {
                onRemove(editing.id);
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
}
