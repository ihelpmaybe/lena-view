/**
 * Canvas coordinate math ported from crypto-tweet-chart/src/chart/coords.ts.
 * See PROVENANCE.md.
 */
export type ViewRange = { from: number; to: number };

export function lowerBound(values: readonly number[], value: number): number {
  let lo = 0;
  let hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (values[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function indexToX(index: number, view: ViewRange, left: number, width: number): number {
  return left + ((index - view.from) / (view.to - view.from)) * width;
}

export function xToIndex(x: number, view: ViewRange, left: number, width: number): number {
  return view.from + ((x - left) / width) * (view.to - view.from);
}

export function clampView(view: ViewRange, count: number, maxAllowedSpan = Infinity): ViewRange {
  const total = Math.max(1, count);
  const maxSpan = Math.max(3, Math.min(Math.max(10, total + 20), maxAllowedSpan));
  const span = Math.max(3, Math.min(maxSpan, view.to - view.from));
  const minStart = -span * 0.8;
  const maxStart = total - span * 0.2;
  const from = Math.max(minStart, Math.min(maxStart, view.from));
  return { from, to: from + span };
}

export function zoomView(
  view: ViewRange,
  count: number,
  factor: number,
  anchorRatio: number,
): ViewRange {
  const span = view.to - view.from;
  const nextSpan = Math.max(3, Math.min(Math.max(10, count + 20), span * factor));
  const anchor = view.from + anchorRatio * span;
  const from = anchor - anchorRatio * nextSpan;
  return clampView({ from, to: from + nextSpan }, count);
}

export function priceTicks(min: number, max: number, count: number): number[] {
  const raw = (max - min) / Math.max(1, count);
  if (!(raw > 0) || !Number.isFinite(raw)) return [min];
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
  const ticks: number[] = [];
  const start = Math.ceil(min / step) * step;
  for (let i = 0; i < 100; i++) {
    const value = start + i * step;
    if (value > max + step * 1e-8) break;
    ticks.push(value);
  }
  return ticks;
}
