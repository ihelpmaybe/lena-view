import { useMemo, useState } from "react";
import type { DeskState } from "../hooks/useDeskState";

type Props = { desk: DeskState };

export function SymbolSearchModal({ desk }: Props) {
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return desk.watchlist;
    return desk.watchlist.filter(
      (w) =>
        w.symbol.toLowerCase().includes(s) ||
        w.name.toLowerCase().includes(s) ||
        w.exchange.toLowerCase().includes(s),
    );
  }, [q, desk.watchlist]);

  return (
    <div
      className="backdrop"
      onClick={() => desk.setShowSymbolSearch(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") desk.setShowSymbolSearch(false);
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-label="Symbol Search"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>Symbol Search</span>
          <button type="button" className="hdr-btn" onClick={() => desk.setShowSymbolSearch(false)}>
            ✕
          </button>
        </div>
        <div className="modal-search">
          <input
            autoFocus
            placeholder="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="modal-body">
          <div className="watch-grid">
            {rows.map((w) => (
              <div
                key={w.symbol}
                className="watch-row"
                onClick={() => desk.pickSymbol(w)}
                role="button"
                tabIndex={0}
              >
                <div className="watch-sym">
                  {w.symbol}
                  <span>
                    {w.exchange} · {w.name}
                  </span>
                </div>
                <div className="watch-last">{w.last}</div>
                <div
                  className={`watch-chg ${w.changePct >= 0 ? "up" : "dn"}`}
                >
                  {w.changePct >= 0 ? "+" : ""}
                  {w.changePct.toFixed(2)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
