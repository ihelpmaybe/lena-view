/** Shared number formatters for legend / panels. */

export function fmtPrice(n: number) {
  if (!Number.isFinite(n) || n === 0) return "—";
  const abs = Math.abs(n);
  if (abs >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (abs >= 1) return n.toFixed(4);
  if (abs >= 1e-9) {
    const leadZeros = Math.max(0, -Math.floor(Math.log10(abs)) - 1);
    const decimals = Math.min(12, leadZeros + 4);
    return n.toFixed(decimals);
  }
  return n.toPrecision(4);
}

export function fmtCompact(n: number) {
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}
