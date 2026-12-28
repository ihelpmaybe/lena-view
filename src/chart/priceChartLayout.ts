import type { ViewRange } from "./canvasCoords.ts";
import type { PriceChartData, PriceChartElement } from "./priceBasedCharts.ts";

export type CompressedLayout = {
  data: PriceChartData;
  first: number;
  last: number;
  cumulative: number[];
  slots: { element: PriceChartElement; slot: number; index: number }[];
  total: number;
  leftFraction: number;
  rightFraction: number;
};

export function buildCompressedLayout(
  data: PriceChartData,
  timeline: readonly number[],
  timelineIndex: ReadonlyMap<number, number>,
  view: ViewRange,
): CompressedLayout | null {
  if (!timeline.length || !data.elements.length) return null;
  const first = Math.max(0, Math.floor(view.from + 0.5));
  const last = Math.min(timeline.length - 1, Math.ceil(view.to - 0.5));
  if (first > last) return null;

  const elements = data.elements;
  let lo = 0;
  let hi = elements.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (elements[mid].time < timeline[first]) lo = mid + 1;
    else hi = mid;
  }

  const cumulative = new Array<number>(last - first + 2).fill(0);
  const slots: CompressedLayout["slots"] = [];
  const counts = new Array<number>(last - first + 1).fill(0);

  // Kagi and Point & Figure columns can continue from before the visible window.
  if (lo > 0 && (data.style === "kagi" || data.style === "pnf")) {
    slots.push({ element: elements[lo - 1], slot: 0, index: first });
    counts[0]++;
  }
  for (let i = lo; i < elements.length; i++) {
    const e = elements[i];
    if (e.time > timeline[last]) break;
    const index = timelineIndex.get(e.time);
    if (index === undefined || index < first || index > last) continue;
    slots.push({ element: e, slot: slots.length, index });
    counts[index - first]++;
  }
  if (!slots.length) return null;
  for (let i = 0; i < counts.length; i++) cumulative[i + 1] = cumulative[i] + counts[i];

  const span = view.to - view.from;
  const leftFraction = Math.max(0, Math.min(0.9, (-0.5 - view.from) / span));
  const rightFraction = Math.max(0, Math.min(0.9 - leftFraction,
    (view.to - (timeline.length - 0.5)) / span));
  return {
    data, first, last, cumulative, slots, total: slots.length,
    leftFraction, rightFraction,
  };
}

export function compressedUnit(m: CompressedLayout, width: number): number {
  const available = width * (1 - m.leftFraction - m.rightFraction);
  return Math.max(0.000001, Math.min(64, available / m.total));
}

function compressedOrigin(m: CompressedLayout, left: number, width: number): number {
  // Keep the latest elements near the price axis when only a few elements are visible.
  return left + width * (1 - m.rightFraction) - m.total * compressedUnit(m, width);
}

export function compressedSlotX(m: CompressedLayout, slot: number, left: number, width: number): number {
  return compressedOrigin(m, left, width) + slot * compressedUnit(m, width);
}

export function compressedIndexToX(
  m: CompressedLayout, index: number, left: number, width: number,
): number {
  const start = m.first - 0.5;
  const end = m.last + 0.5;
  if (index < start) return compressedSlotX(m, index - start, left, width);
  if (index > end) return compressedSlotX(m, m.total + index - end, left, width);
  const j = Math.min(m.last - m.first, Math.floor(index - start));
  const fraction = index - start - j;
  const c = m.cumulative[j] + fraction * (m.cumulative[j + 1] - m.cumulative[j]);
  return compressedSlotX(m, c, left, width);
}

export function compressedXToIndex(
  m: CompressedLayout, x: number, left: number, width: number,
): number {
  const c = (x - compressedOrigin(m, left, width)) / compressedUnit(m, width);
  const start = m.first - 0.5;
  if (c < 0) return start + c;
  if (c > m.total) return m.last + 0.5 + c - m.total;
  let lo = 0;
  let hi = m.cumulative.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (m.cumulative[mid] <= c) lo = mid + 1;
    else hi = mid;
  }
  let j = lo - 1;
  while (j > 0 && (j >= m.cumulative.length - 1 || m.cumulative[j + 1] === m.cumulative[j])) j--;
  const weight = m.cumulative[j + 1] - m.cumulative[j];
  return start + j + (weight > 0 ? (c - m.cumulative[j]) / weight : 0);
}
