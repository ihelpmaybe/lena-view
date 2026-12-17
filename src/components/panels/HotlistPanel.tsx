import type { DeskState } from "../../hooks/useDeskState";
import { fmtPrice } from "../../lib/format";

type Props = { desk: DeskState };

function safeAbsChange(n: number): number {
  return Number.isFinite(n) ? Math.abs(n) : -1;
}

export function HotlistPanel({ desk }: Props) {
  const sorted = [...desk.watchlist].sort(
    (a, b) => safeAbsChange(b.changePct) - safeAbsChange(a.changePct),
  );
  if (!sorted.length) {
    return <div className="tree-empty">No symbols in watchlist</div>;
  }
  return (
    <div className="watch-grid peer-layout">
      {sorted.map((w) => {
        const chg = Number.isFinite(w.changePct) ? w.changePct : 0;
        const up = chg >= 0;
        const active = desk.symbol.symbol === w.symbol;
        return (
          <div
            key={w.symbol}
            className={`watch-row${active ? " active" : ""}`}
            aria-current={active ? "true" : undefined}
            onClick={() => desk.pickSymbol(w)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                desk.pickSymbol(w);
              }
            }}
            role="button"
            tabIndex={0}
          >
            <div className="watch-sym">
              {w.symbol}
              <span>Hotlist</span>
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
  );
}
