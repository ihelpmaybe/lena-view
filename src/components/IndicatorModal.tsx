import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Bar } from "../data/ohlc";
import { INDICATORS } from "../data/markets";
import type { DeskState } from "../hooks/useDeskState";
import { useModalDialog } from "../hooks/useModalDialog";
import { exportIndicatorsCsv } from "../lib/indicatorExport";
import { INDICATOR_PRESETS } from "../lib/indicatorPresets";
import { IndicatorParamFields } from "./IndicatorParamFields";

type Props = { desk: DeskState; bars: Bar[] };
type Tab = "catalog" | "active";

export function IndicatorModal({ desk, bars }: Props) {
  const close = useCallback(
    () => desk.setShowIndicatorMenu(false),
    [desk.setShowIndicatorMenu],
  );
  const { backdropProps, dialogProps } = useModalDialog(close);
  const revokeTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const id of revokeTimersRef.current) window.clearTimeout(id);
      revokeTimersRef.current = [];
    };
  }, []);

  const downloadCsv = () => {
    const text = exportIndicatorsCsv(bars, desk.indicators);
    if (!text.trim()) return;
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const safeSym = desk.symbol.symbol.replace(/[^\w.-]+/g, "_");
    const a = document.createElement("a");
    a.href = url;
    a.download = `lena-indicators-${safeSym}.csv`;
    a.click();
    const timer = window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
    revokeTimersRef.current.push(timer);
  };

  // Always land on Add so catalog items (RSI, …) are visible; Active is one click away.
  const [tab, setTab] = useState<Tab>("catalog");
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    return INDICATORS.map((g) => ({
      ...g,
      items: g.items.filter((i) => !s || i.toLowerCase().includes(s)),
    })).filter((g) => g.items.length > 0);
  }, [q]);

  return (
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal ind-modal"
        aria-label="Indicators"
        {...dialogProps}
      >
        <div className="modal-head">
          <span>Indicators</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={close}>
            ✕
          </button>
        </div>

        <div className="ind-tabs">
          <button
            type="button"
            className={`ind-tab${tab === "active" ? " active" : ""}`}
            onClick={() => setTab("active")}
          >
            Active ({desk.indicators.length})
          </button>
          <button
            type="button"
            className={`ind-tab${tab === "catalog" ? " active" : ""}`}
            onClick={() => setTab("catalog")}
          >
            Add
          </button>
        </div>

        {tab === "catalog" && (
          <>
            <div className="ind-presets">
              <div className="menu-section">Presets</div>
              <div className="ind-presets-grid">
                {INDICATOR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="ind-preset-card"
                    onClick={() => {
                      desk.applyIndicatorPreset(preset.names);
                      setTab("active");
                    }}
                  >
                    <strong>{preset.label}</strong>
                    <span>{preset.blurb}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="modal-search">
              <input
                autoFocus
                placeholder="Search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="modal-body" style={{ padding: 8 }}>
              {!groups.length && <div className="tree-empty">No matching indicators</div>}
              {groups.map((g) => (
                <div key={g.group}>
                  <div className="menu-section">{g.group}</div>
                  {g.items.map((name) => (
                    <button
                      key={name}
                      type="button"
                      className="menu-item"
                      onClick={() => {
                        desk.addIndicator(name);
                        setTab("active");
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "active" && (
          <div className="modal-body ind-active-body">
            {!desk.indicators.length && (
              <div className="tree-empty">No indicators on this chart. Use Add.</div>
            )}
            {!!desk.indicators.length && (
              <div className="ind-active-actions" style={{ marginBottom: 8 }}>
                <button type="button" className="hdr-btn" onClick={downloadCsv}>
                  Export CSV
                </button>
              </div>
            )}
            <div className="ind-active-grid">
              {desk.indicators.map((ind) => {
                const hidden = ind.visible === false;
                return (
                  <div key={ind.id} className={`ind-active-card${hidden ? " is-hidden" : ""}`}>
                    <div className="ind-active-top">
                      <strong>{ind.name}</strong>
                      <span className="ind-active-pane">{ind.pane}</span>
                    </div>
                    <IndicatorParamFields ind={ind} onUpdate={desk.updateIndicator} />
                    <div className="ind-active-actions">
                      <button
                        type="button"
                        className="hdr-btn"
                        onClick={() => desk.toggleIndicatorVisible(ind.id)}
                      >
                        {hidden ? "Show" : "Hide"}
                      </button>
                      <button
                        type="button"
                        className="hdr-btn"
                        onClick={() => desk.removeIndicator(ind.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
