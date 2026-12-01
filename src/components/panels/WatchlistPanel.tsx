import type { DeskState } from "../../hooks/useDeskState";
import { fmtPrice } from "../../lib/format";

type Props = { desk: DeskState };

export function WatchlistPanel({ desk }: Props) {
  return (
    <>
      <div className="watch-head">
        <span>Symbol</span>
        <span>Last / Chg%</span>
      </div>
      <div className="watch-grid">
        {desk.watchlist.map((w) => {
          const up = w.changePct >= 0;
          return (
            <div
              key={w.symbol}
              className={`watch-row${desk.symbol.symbol === w.symbol ? " active" : ""}`}
              onClick={() => desk.pickSymbol(w)}
              onKeyDown={(e) => {
                if (e.key === "Enter") desk.pickSymbol(w);
              }}
              role="button"
              tabIndex={0}
            >
              <div className="watch-sym">
                {w.symbol}
                <span>
                  {w.exchange} · {w.name}
                </span>
              </div>
              <div className="watch-last">{fmtPrice(w.last)}</div>
              <div className={`watch-chg ${up ? "up" : "dn"}`}>
                {up ? "+" : ""}
                {w.changePct.toFixed(2)}%
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
