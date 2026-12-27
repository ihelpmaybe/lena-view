import type { Bar } from "../data/ohlc";

type Props = {
  /** Higher-TF aggregated bars (ghost candles). */
  bars: Bar[];
  /** Active chart bars for time alignment labels. */
  baseCount: number;
  higherLabel: string;
};

/**
 * Honest MTF chrome strip — lists higher-TF OHLC ghosts.
 * Full SVG candle sync stays with native canvas renderer compare path when wired.
 */
export function MtfGhostOverlay({ bars, baseCount, higherLabel }: Props) {
  if (!bars.length) return null;
  const last = bars[bars.length - 1]!;
  const fmt = (n: number) => (Number.isFinite(n) ? n.toPrecision(4) : "—");
  return (
    <div className="mtf-overlay-chip" title="Multi-timeframe overlay (local aggregate)">
      <span className="mtf-badge">MTF {higherLabel}</span>
      <span>
        {bars.length} HTF · last O{fmt(last.open)} H{fmt(last.high)} L
        {fmt(last.low)} C{fmt(last.close)}
      </span>
      <span className="mtf-muted">over {baseCount} LTF bars</span>
    </div>
  );
}
