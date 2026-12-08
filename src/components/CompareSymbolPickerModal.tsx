import { useEffect, useMemo, useState } from "react";
import { filterWatchlist } from "../feeds/symbolCatalog";
import { symbolColor } from "../lib/symbolColor";
import type { DeskState } from "../hooks/useDeskState";

type Props = { desk: DeskState };

/** Pick overlay compare symbols (multi-toggle). */
export function CompareSymbolPickerModal({ desk }: Props) {
  const close = () => desk.setShowComparePicker(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") desk.setShowComparePicker(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desk]);

  const [q, setQ] = useState("");
  const rows = useMemo(
    () =>
      filterWatchlist(desk.watchlist, q).filter((w) => w.symbol !== desk.symbol.symbol),
    [q, desk.watchlist, desk.symbol.symbol],
  );

  return (
    <div className="backdrop" onClick={close}>
      <div
        className="modal"
        role="dialog"
        aria-label="Compare symbol"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>Compare symbol</span>
          <button type="button" className="hdr-btn" onClick={close}>
            ✕
          </button>
        </div>
        <p className="modal-hint" style={{ padding: "0 16px", margin: 0, fontSize: 12 }}>
          Overlay % change from first bar. Enables percent scale on the main chart.
        </p>
        <div className="modal-search">
          <input
            autoFocus
            placeholder="Search symbol"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="modal-body">
          <div className="watch-grid">
            {rows.map((w) => {
              const active = desk.compare.includes(w.symbol);
              return (
                <div
                  key={w.symbol}
                  className={`watch-row${active ? " active" : ""}`}
                  onClick={() => desk.toggleCompareSymbol(w.symbol)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") desk.toggleCompareSymbol(w.symbol);
                  }}
                >
                  <div className="watch-sym">
                    <span
                      className="watch-swatch"
                      style={{ background: symbolColor(w.symbol, "compare") }}
                      aria-hidden
                    />
                    {w.symbol}
                    <span>
                      {w.exchange} · {w.name}
                    </span>
                  </div>
                  <div className="watch-last">{w.last}</div>
                  <div className={`watch-chg ${active ? "up" : ""}`}>
                    {active ? "On chart" : "Add"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {desk.compare.length > 0 && (
          <div className="modal-foot" style={{ padding: "8px 16px 16px", display: "flex", gap: 8 }}>
            <button
              type="button"
              className="hdr-btn"
              onClick={() => desk.setCompare([])}
            >
              Clear all
            </button>
            <button type="button" className="hdr-btn primary" style={{ marginLeft: "auto" }} onClick={close}>
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}