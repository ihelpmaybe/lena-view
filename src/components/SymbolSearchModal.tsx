import { useCallback, useMemo, useState } from "react";
import { filterWatchlist } from "../feeds/symbolCatalog";
import type { WatchItem } from "../data/markets";
import { fmtPrice } from "../lib/format";
import type { DeskState } from "../hooks/useDeskState";
import { useModalDialog } from "../hooks/useModalDialog";

type Props = { desk: DeskState };

function SymbolRow({ w, onPick }: { w: WatchItem; onPick: () => void }) {
  const chg = Number.isFinite(w.changePct) ? w.changePct : 0;
  return (
    <div
      className="watch-row"
      onClick={onPick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick();
        }
      }}
    >
      <div className="watch-sym">
        {w.symbol}
        <span>
          {w.exchange} · {w.name}
        </span>
      </div>
      <div className="watch-last">{Number.isFinite(w.last) ? fmtPrice(w.last) : "—"}</div>
      <div className={`watch-chg ${chg >= 0 ? "up" : "dn"}`}>
        {chg >= 0 ? "+" : ""}
        {chg.toFixed(2)}%
      </div>
    </div>
  );
}

export function SymbolSearchModal({ desk }: Props) {
  const close = useCallback(
    () => desk.setShowSymbolSearch(false),
    [desk.setShowSymbolSearch],
  );
  const { backdropProps, dialogProps } = useModalDialog(close);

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
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal"
        aria-label="Symbol Search"
        {...dialogProps}
      >
        <div className="modal-head">
          <span>Symbol Search</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={close}>
            ✕
          </button>
        </div>
        <div className="modal-search">
          <input
            autoFocus
            placeholder="Search"
            maxLength={64}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && rows.length > 0) {
                e.preventDefault();
                desk.pickSymbol(rows[0]!);
              }
            }}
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
          {!rows.length ? (
            <div className="tree-empty">No matching symbols</div>
          ) : (
            <div className="watch-grid">
              {rows.map((w) => (
                <SymbolRow key={w.symbol} w={w} onPick={() => desk.pickSymbol(w)} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
