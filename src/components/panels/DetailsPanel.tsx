import type { DeskState } from "../../hooks/useDeskState";
import { fmtPrice } from "../../lib/format";

type Props = { desk: DeskState };

export function DetailsPanel({ desk }: Props) {
  const s = desk.symbol;
  return (
    <div className="detail-block">
      <div className="detail-title">
        {s.symbol} · {s.name}
      </div>
      <div className="detail-grid">
        <div className="detail-cell">
          <label>Last</label>
          <div>{fmtPrice(s.last)}</div>
        </div>
        <div className="detail-cell">
          <label>Change</label>
          {(() => {
            const chg = Number.isFinite(s.changePct) ? s.changePct : 0;
            return (
              <div className={chg >= 0 ? "watch-chg up" : "watch-chg dn"}>
                {chg >= 0 ? "+" : ""}
                {chg.toFixed(2)}%
              </div>
            );
          })()}
        </div>
        <div className="detail-cell">
          <label>Open</label>
          <div>{fmtPrice(Number.isFinite(desk.ohlc.o) && desk.ohlc.o > 0 ? desk.ohlc.o : s.last)}</div>
        </div>
        <div className="detail-cell">
          <label>High</label>
          <div>{fmtPrice(Number.isFinite(desk.ohlc.h) && desk.ohlc.h > 0 ? desk.ohlc.h : s.last)}</div>
        </div>
        <div className="detail-cell">
          <label>Low</label>
          <div>{fmtPrice(Number.isFinite(desk.ohlc.l) && desk.ohlc.l > 0 ? desk.ohlc.l : s.last)}</div>
        </div>
        <div className="detail-cell">
          <label>Volume</label>
          <div>
            {Number.isFinite(desk.ohlc.v) && desk.ohlc.v > 0
              ? desk.ohlc.v.toLocaleString()
              : "—"}
          </div>
        </div>
        <div className="detail-cell">
          <label>Exchange</label>
          <div>{s.exchange}</div>
        </div>
        <div className="detail-cell">
          <label>Interval</label>
          <div>{desk.interval}</div>
        </div>
      </div>
    </div>
  );
}
