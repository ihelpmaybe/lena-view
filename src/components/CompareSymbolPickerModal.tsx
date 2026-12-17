import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { filterWatchlist } from "../feeds/symbolCatalog";
import { fmtPrice } from "../lib/format";
import { symbolColor } from "../lib/symbolColor";
import type { DeskState } from "../hooks/useDeskState";
import { useModalDialog } from "../hooks/useModalDialog";

type Props = { desk: DeskState };

/** Pick overlay compare symbols (multi-toggle). */
export function CompareSymbolPickerModal({ desk }: Props) {
  const close = useCallback(
    () => desk.setShowComparePicker(false),
    [desk.setShowComparePicker],
  );
  const { backdropProps, dialogProps } = useModalDialog(close);

  const [q, setQ] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rows = useMemo(
    () =>
      filterWatchlist(desk.watchlist, q).filter((w) => w.symbol !== desk.symbol.symbol),
    [q, desk.watchlist, desk.symbol.symbol],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [q]);

  const clampedIndex = rows.length ? Math.min(activeIndex, rows.length - 1) : -1;

  useEffect(() => {
    if (clampedIndex >= 0) {
      rowRefs.current[clampedIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [clampedIndex]);

  return (
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal"
        aria-label="Compare symbol"
        {...dialogProps}
      >
        <div className="modal-head">
          <span>Compare symbol</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={close}>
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
            aria-label="Search compare symbol"
            maxLength={64}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (!rows.length) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => (i + 1) % rows.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => (i - 1 + rows.length) % rows.length);
              } else if (e.key === "Enter") {
                e.preventDefault();
                const target = rows[clampedIndex] ?? rows[0];
                if (target) desk.toggleCompareSymbol(target.symbol);
              }
            }}
          />
        </div>
        <div className="modal-body">
          {!rows.length ? (
            <div className="tree-empty">No matching symbols</div>
          ) : (
            <div className="watch-grid" role="listbox" aria-label="Compare symbols">
              {rows.map((w, idx) => {
                const active = desk.compare.includes(w.symbol);
                const focused = idx === clampedIndex;
                return (
                  <div
                    key={w.symbol}
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    className={`watch-row${active || focused ? " active" : ""}`}
                    onClick={() => desk.toggleCompareSymbol(w.symbol)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    role="option"
                    aria-selected={active}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        desk.toggleCompareSymbol(w.symbol);
                      }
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
                    <div className="watch-last">
                      {Number.isFinite(w.last) ? fmtPrice(w.last) : "—"}
                    </div>
                    <div className={`watch-chg ${active ? "up" : ""}`}>
                      {active ? "On chart" : "Add"}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
