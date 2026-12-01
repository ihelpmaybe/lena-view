import { useMemo, useState } from "react";
import { INDICATORS } from "../data/markets";
import type { DeskState } from "../hooks/useDeskState";
import { canTunePeriod } from "../lib/indicatorMeta";

type Props = { desk: DeskState };
type Tab = "catalog" | "active";

export function IndicatorModal({ desk }: Props) {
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
    <div className="backdrop" onClick={() => desk.setShowIndicatorMenu(false)}>
      <div
        className="modal ind-modal"
        role="dialog"
        aria-label="Indicators"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>Indicators</span>
          <button type="button" className="hdr-btn" onClick={() => desk.setShowIndicatorMenu(false)}>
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
            <div className="modal-search">
              <input
                autoFocus
                placeholder="Search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="modal-body" style={{ padding: 8 }}>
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
            <div className="ind-active-grid">
              {desk.indicators.map((ind) => {
                const hidden = ind.visible === false;
                return (
                  <div key={ind.id} className={`ind-active-card${hidden ? " is-hidden" : ""}`}>
                    <div className="ind-active-top">
                      <strong>{ind.name}</strong>
                      <span className="ind-active-pane">{ind.pane}</span>
                    </div>
                    {canTunePeriod(ind.name) && (
                      <label className="legend-field">
                        <span>Period</span>
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={ind.period ?? 14}
                          onChange={(e) => {
                            const n = Math.max(1, Math.min(500, Number(e.target.value) || 1));
                            desk.updateIndicator(ind.id, { period: n });
                          }}
                        />
                      </label>
                    )}
                    {/bollinger/i.test(ind.name) && (
                      <label className="legend-field">
                        <span>StdDev</span>
                        <input
                          type="number"
                          min={0.5}
                          max={5}
                          step={0.1}
                          value={ind.stdDev ?? 2}
                          onChange={(e) => {
                            const n = Math.max(0.5, Math.min(5, Number(e.target.value) || 2));
                            desk.updateIndicator(ind.id, { stdDev: n });
                          }}
                        />
                      </label>
                    )}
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
