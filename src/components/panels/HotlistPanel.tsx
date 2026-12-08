import type { DeskState } from "../../hooks/useDeskState";
import { fmtPrice } from "../../lib/format";

type Props = { desk: DeskState };

export function HotlistPanel({ desk }: Props) {
  const sorted = [...desk.watchlist].sort(
    (a, b) => Math.abs(b.changePct) - Math.abs(a.changePct),
  );
  return (
    <div className="watch-grid peer-layout">
      {sorted.map((w) => {
        const up = w.changePct >= 0;
        return (
          <div
            key={w.symbol}
            className="watch-row"
            onClick={() => desk.pickSymbol(w)}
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
              {w.changePct.toFixed(2)}%
            </div>
          </div>
        );
      })}
    </div>
  );
}
