import type { DeskState } from "../../hooks/useDeskState";
import { useWatchlistQuotes } from "../../hooks/useWatchlistQuotes";
import { setCompareDragData } from "../../lib/compareDrag";
import { fmtPrice } from "../../lib/format";
import { symbolColor } from "../../lib/symbolColor";

type Props = { desk: DeskState };

export function WatchlistPanel({ desk }: Props) {
  const rows = useWatchlistQuotes(desk);

  return (
    <>
      <div className="watch-head">
        <span>Symbol</span>
        <span>Last / Chg%</span>
      </div>
      <p className="watch-drag-hint">Drag a row onto the chart to compare</p>
      <div className="watch-grid peer-layout">
        {!rows.length && <div className="tree-empty">No symbols loaded</div>}
        {rows.map((w) => {
          const chg = Number.isFinite(w.changePct) ? w.changePct : 0;
          const up = chg >= 0;
          const active = desk.symbol.symbol === w.symbol;
          return (
            <div
              key={w.symbol}
              className={`watch-row${active ? " active" : ""}`}
              aria-current={active ? "true" : undefined}
              draggable
              onDragStart={(e) => {
                setCompareDragData(e.dataTransfer, w.symbol);
              }}
              onClick={() => desk.pickSymbol(w)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  desk.pickSymbol(w);
                }
              }}
              role="button"
              tabIndex={0}
              title="Click to chart · drag to compare"
            >
              <div className="watch-sym">
                <span
                  className="watch-swatch"
                  style={{ background: symbolColor(w.symbol) }}
                  aria-hidden
                />
                {w.symbol}
                <span>
                  {w.exchange} · {w.name}
                </span>
              </div>
              <div className="watch-last">{fmtPrice(w.last)}</div>
              <div className={`watch-chg ${up ? "up" : "dn"}`}>
                {up ? "+" : ""}
                {chg.toFixed(2)}%
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
