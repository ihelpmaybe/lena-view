import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { filterWatchlist } from "../feeds/symbolCatalog";
import type { WatchItem } from "../data/markets";
import { fmtPrice } from "../lib/format";
import type { DeskState } from "../hooks/useDeskState";
import { useModalDialog } from "../hooks/useModalDialog";

type Props = { desk: DeskState };

function SymbolRow({
  w,
  focused,
  rowRef,
  onHover,
  onPick,
}: {
  w: WatchItem;
  focused: boolean;
  rowRef: (el: HTMLDivElement | null) => void;
  onHover: () => void;
  onPick: () => void;
}) {
  const chg = Number.isFinite(w.changePct) ? w.changePct : 0;
  return (
    <div
      ref={rowRef}
      className={`watch-row${focused ? " active" : ""}`}
      onClick={onPick}
      onMouseEnter={onHover}
      role="option"
      aria-selected={focused}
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

function targetLabel(target: DeskState["symbolPickTarget"]): string {
  if (target === "pane2") return " · Pane 2";
  if (target === "pane3") return " · Pane 3";
  if (target === "pane4") return " · Pane 4";
  return "";
}

export function SymbolSearchModal({ desk }: Props) {
  const close = useCallback(
    () => desk.setShowSymbolSearch(false),
    [desk.setShowSymbolSearch],
  );
  const { backdropProps, dialogProps } = useModalDialog(close);

  const [q, setQ] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rows = useMemo(() => filterWatchlist(desk.watchlist, q), [q, desk.watchlist]);
  const recentRows = useMemo(() => {
    if (q.trim()) return [];
    const map = new Map(desk.watchlist.map((w) => [w.symbol, w]));
    return desk.symbolRecent
      .map((sym) => map.get(sym))
      .filter((w): w is NonNullable<typeof w> => Boolean(w));
  }, [desk.symbolRecent, desk.watchlist, q]);

  const flatRows = useMemo(
    () => [...recentRows, ...rows],
    [recentRows, rows],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [q]);

  const clampedIndex = flatRows.length ? Math.min(activeIndex, flatRows.length - 1) : -1;

  useEffect(() => {
    if (clampedIndex >= 0) {
      rowRefs.current[clampedIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [clampedIndex]);

  return (
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal"
        aria-label="Symbol Search"
        {...dialogProps}
      >
        <div className="modal-head">
          <span>Symbol Search{targetLabel(desk.symbolPickTarget)}</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={close}>
            ✕
          </button>
        </div>
        <div className="modal-search">
          <input
            autoFocus
            placeholder="Search"
            aria-label="Search symbol"
            maxLength={64}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (!flatRows.length) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => (i + 1) % flatRows.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => (i - 1 + flatRows.length) % flatRows.length);
              } else if (e.key === "Enter") {
                e.preventDefault();
                const target = flatRows[clampedIndex] ?? flatRows[0];
                if (target) desk.pickSymbol(target);
              }
            }}
          />
        </div>
        <div className="modal-body" role="listbox" aria-label="Symbols">
          {!!recentRows.length && (
            <>
              <div className="modal-section">Recent</div>
              <div className="watch-grid">
                {recentRows.map((w, idx) => (
                  <SymbolRow
                    key={`recent-${w.symbol}`}
                    w={w}
                    focused={idx === clampedIndex}
                    rowRef={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    onHover={() => setActiveIndex(idx)}
                    onPick={() => desk.pickSymbol(w)}
                  />
                ))}
              </div>
            </>
          )}
          <div className="modal-section">{q.trim() ? "Results" : "All symbols"}</div>
          {!rows.length ? (
            <div className="tree-empty">No matching symbols</div>
          ) : (
            <div className="watch-grid">
              {rows.map((w, idx) => {
                const flatIdx = recentRows.length + idx;
                return (
                  <SymbolRow
                    key={w.symbol}
                    w={w}
                    focused={flatIdx === clampedIndex}
                    rowRef={(el) => {
                      rowRefs.current[flatIdx] = el;
                    }}
                    onHover={() => setActiveIndex(flatIdx)}
                    onPick={() => desk.pickSymbol(w)}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
