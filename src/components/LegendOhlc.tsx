import type { OhlcReadout } from "../chart/types";
import { fmtCompact, fmtPrice } from "../lib/format";

type Props = {
  ohlc: OhlcReadout;
  className?: string;
};

/** OHLC + change readout meant to sit beside the symbol legend label. */
export function LegendOhlc({ ohlc, className }: Props) {
  const chg = Number.isFinite(ohlc.chg) ? ohlc.chg : 0;
  const chgUp = chg >= 0;
  const chip = className === "chip";
  return (
    <span
      className={chip ? "legend-ohlc legend-ohlc-chip" : className ? `legend-ohlc ${className}` : "legend-ohlc"}
      title="Crosshair OHLC readout"
    >
      <span>
        O <b>{fmtPrice(ohlc.o)}</b>
      </span>
      <span>
        H <b>{fmtPrice(ohlc.h)}</b>
      </span>
      <span>
        L <b>{fmtPrice(ohlc.l)}</b>
      </span>
      <span>
        C <b className={chgUp ? "up" : "dn"}>{fmtPrice(ohlc.c)}</b>
      </span>
      <span className={chgUp ? "up" : "dn"}>
        {chgUp ? "+" : ""}
        {chg.toFixed(2)}%
      </span>
      <span className="vol">Vol {ohlc.v ? fmtCompact(ohlc.v) : "—"}</span>
    </span>
  );
}
