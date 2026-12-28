import type { Bar } from "../data/ohlc.ts";

export type PriceChartStyle = "renko" | "kagi" | "pnf" | "linebreak";
export type CustomChartStyle = PriceChartStyle | "columns" | "highLow";

export type PriceChartElement = {
  /** Timestamp of the source bar that created this element. */
  time: number;
  /** Timestamp of the latest source bar that extended this element. */
  endTime: number;
  open: number;
  close: number;
  high: number;
  low: number;
  direction: 1 | -1;
  /** Kagi trend state at the beginning of the element. */
  yang?: boolean;
  /** Price at which a Kagi element changes between yang and yin. */
  switchAt?: number;
};

export type PriceChartData = {
  style: PriceChartStyle;
  size: number;
  elements: PriceChartElement[];
};

export type PriceChartOptions = {
  size?: number;
  reversal?: number;
  lines?: number;
};

export function isPriceChartStyle(style: string): style is PriceChartStyle {
  return style === "renko" || style === "kagi" || style === "pnf" || style === "linebreak";
}

export function isCustomChartStyle(style: string): style is CustomChartStyle {
  return isPriceChartStyle(style) || style === "columns" || style === "highLow";
}

const EPS = 1e-9;
const MAX_ELEMENTS = 100_000;

function automaticSize(bars: readonly Bar[], style: PriceChartStyle): number {
  // These charts are built from closes, so size their boxes from close-to-close movement.
  let variation = 0;
  for (let i = 1; i < bars.length; i++) variation += Math.abs(bars[i].close - bars[i - 1].close);
  let size = bars.length > 1 ? variation / (bars.length - 1) : 0;
  if (!(size > 0)) {
    for (const b of bars) size = Math.max(size, b.high - b.low);
  }
  if (!(size > 0)) {
    const first = Math.abs(bars[0]?.close ?? 0);
    size = first > 0 ? first * 0.01 : 1;
  }
  if (style === "renko") size *= 0.75;
  if (style === "kagi") size *= 1.25;
  if (style === "pnf") size *= 0.5;

  // Bound work for extreme price jumps or unusually small volatility.
  if (variation / size > MAX_ELEMENTS) size = variation / MAX_ELEMENTS;
  return size;
}

function element(time: number, open: number, close: number, direction: 1 | -1): PriceChartElement {
  return {
    time, endTime: time, open, close,
    high: Math.max(open, close), low: Math.min(open, close), direction,
  };
}

function steps(distance: number, size: number): number {
  if (distance <= 0) return 0;
  return Math.max(0, Math.floor(distance / size + EPS));
}

export function buildPriceChart(
  input: readonly Bar[],
  style: PriceChartStyle,
  options: PriceChartOptions = {},
): PriceChartData {
  const bars = input.filter((b) =>
    [Number(b.time), b.open, b.high, b.low, b.close].every(Number.isFinite));
  const explicit = options.size !== undefined && Number.isFinite(options.size) && options.size > 0;
  const size = explicit ? options.size! : automaticSize(bars, style);
  const elements: PriceChartElement[] = [];
  const result: PriceChartData = { style, size, elements };
  if (!bars.length) return result;

  const initial = bars[0].close;
  const reversal = Math.max(1, Math.floor(options.reversal ?? 3));
  const lines = Math.max(1, Math.floor(options.lines ?? 3));
  const anchor = initial;
  const level = (n: number) => anchor + n * size;
  let renkoLevel = 0;
  let pnfEnd = 0;

  for (let i = 1; i < bars.length; i++) {
    const price = bars[i].close;
    const time = Number(bars[i].time);
    let last = elements[elements.length - 1];

    if (style === "renko") {
      let direction: 1 | -1 | 0 = 0;
      let count = 0;
      if (!last) {
        const up = steps(price - initial, size);
        const down = steps(initial - price, size);
        if (up) { direction = 1; count = up; }
        else if (down) { direction = -1; count = down; }
      } else if (last.direction === 1) {
        const up = steps(price - last.close, size);
        const down = steps(last.close - price, size);
        if (up) { direction = 1; count = up; }
        else if (down >= 2) { direction = -1; count = down - 1; }
      } else {
        const down = steps(last.close - price, size);
        const up = steps(price - last.close, size);
        if (down) { direction = -1; count = down; }
        else if (up >= 2) { direction = 1; count = up - 1; }
      }
      if (direction !== 0) {
        if (last && direction !== last.direction) renkoLevel += direction;
        for (let n = 0; n < count; n++) {
          const open = level(renkoLevel);
          renkoLevel += direction;
          elements.push(element(time, open, level(renkoLevel), direction));
        }
      }
      continue;
    }

    if (style === "kagi") {
      if (!last) {
        if (Math.abs(price - initial) + size * EPS >= size) {
          const direction = price > initial ? 1 : -1;
          elements.push({ ...element(time, initial, price, direction), yang: direction === 1 });
        }
        continue;
      }
      if ((last.direction === 1 && price > last.close) ||
          (last.direction === -1 && price < last.close)) {
        last.close = price;
        last.endTime = time;
      } else if (
        (last.direction === 1 && last.close - price + size * EPS >= size) ||
        (last.direction === -1 && price - last.close + size * EPS >= size)
      ) {
        const direction = last.direction === 1 ? -1 : 1;
        elements.push(element(time, last.close, price, direction));
      }
      last = elements[elements.length - 1];
      last.high = Math.max(last.open, last.close);
      last.low = Math.min(last.open, last.close);
      continue;
    }

    if (style === "pnf") {
      if (!last) {
        const up = steps(price - initial, size);
        const down = steps(initial - price, size);
        if (up > 0) {
          pnfEnd = up;
          // P&F open and close are the inclusive first and last symbol levels.
          elements.push(element(time, level(1), level(up), 1));
        } else if (down > 0) {
          pnfEnd = -down;
          elements.push(element(time, level(-1), level(-down), -1));
        }
        continue;
      }
      if (last.direction === 1) {
        const up = steps(price - last.close, size);
        const down = steps(last.close - price, size);
        if (up > 0) {
          pnfEnd += up;
          last.close = level(pnfEnd);
          last.high = last.close;
          last.endTime = time;
        } else if (down >= reversal) {
          const open = level(pnfEnd - 1);
          pnfEnd -= down;
          elements.push(element(time, open, level(pnfEnd), -1));
        }
      } else {
        const down = steps(last.close - price, size);
        const up = steps(price - last.close, size);
        if (down > 0) {
          pnfEnd -= down;
          last.close = level(pnfEnd);
          last.low = last.close;
          last.endTime = time;
        } else if (up >= reversal) {
          const open = level(pnfEnd + 1);
          pnfEnd += up;
          elements.push(element(time, open, level(pnfEnd), 1));
        }
      }
      continue;
    }

    // Three-line break by default.
    if (!last) {
      if (price !== initial) elements.push(element(time, initial, price, price > initial ? 1 : -1));
      continue;
    }
    let high = -Infinity;
    let low = Infinity;
    for (let j = Math.max(0, elements.length - lines); j < elements.length; j++) {
      high = Math.max(high, elements[j].high);
      low = Math.min(low, elements[j].low);
    }
    if (last.direction === 1) {
      if (price > last.close) elements.push(element(time, last.close, price, 1));
      else if (price < low) elements.push(element(time, last.open, price, -1));
    } else {
      if (price < last.close) elements.push(element(time, last.close, price, -1));
      else if (price > high) elements.push(element(time, last.open, price, 1));
    }
  }

  if (style === "kagi") {
    let yang = elements[0]?.direction !== -1;
    for (let i = 0; i < elements.length; i++) {
      const e = elements[i];
      e.yang = yang;
      // The previous turning point of the opposite kind is two elements back.
      const previous = elements[i - 2];
      if (!previous) continue;
      if (!yang && e.direction === 1 && e.close > previous.close) {
        e.switchAt = previous.close;
        yang = true;
      } else if (yang && e.direction === -1 && e.close < previous.close) {
        e.switchAt = previous.close;
        yang = false;
      }
    }
  }
  return result;
}
