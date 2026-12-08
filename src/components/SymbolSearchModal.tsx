import { useEffect, useMemo, useState } from "react";
import { filterWatchlist } from "../feeds/symbolCatalog";
import type { WatchItem } from "../data/markets";
import type { DeskState } from "../hooks/useDeskState";

type Props = { desk: DeskState };

function SymbolRow({ w, onPick }: { w: WatchItem; onPick: () => void }) {
  return (
    <div
      className="watch-row"
      onClick={onPick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") onPick();
      }}
    >
      <div className="watch-sym">
        {w.symbol}
        <span>
          {w.exchange} · {w.name}
        </span>
      </div>
      <div className="watch-last">{w.last}</div>
      <div className={`watch-chg ${w.changePct >= 0 ? "up" : "dn"}`}>
        {w.changePct >= 0 ? "+" : ""}
        {w.changePct.toFixed(2)}%
      </div>
    </div>
  );
}

export function SymbolSearchModal({ desk }: Props) {
  const close = () => desk.setShowSymbolSearch(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") desk.setShowSymbolSearch(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desk]);

  const [q, setQ] = useState("");
  const rows = useMemo(() => filterWatchlist(desk.watchlist, q), [q, desk.watchlist]);
  const recentRows = useMemo(() => {
    if (q.trim()) return [];
    const map = new Map(desk.watchlist.map((w) => [w.symbol, w]));
    return desk.symbolRecent
      .map((sym) => map.get(sym))
      .filter((w): w is NonNullable<typeof w> => Boolean(w));
  }, [desk.symbolRecent, desk.watchlist, q]);

  return (
    <div className="backdrop" onClick={close}>
      <div
        className="modal"
        role="dialog"
        aria-label="Symbol Search"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>Symbol Search</span>
          <button type="button" className="hdr-btn" onClick={close}>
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
          {!!recentRows.length && (
            <>
              <div className="modal-section">Recent</div>
              <div className="watch-grid">
                {recentRows.map((w) => (
                  <SymbolRow key={`recent-${w.symbol}`} w={w} onPick={() => desk.pickSymbol(w)} />
                ))}
              </div>
            </>
          )}
          <div className="modal-section">{q.trim() ? "Results" : "All symbols"}</div>
          <div className="watch-grid">
            {rows.map((w) => (
              <SymbolRow key={w.symbol} w={w} onPick={() => desk.pickSymbol(w)} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
