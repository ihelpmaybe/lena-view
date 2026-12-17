import type { RawBarJson } from "./range";

export type FixtureDocument = {
  symbol: string;
  interval: string;
  bars: RawBarJson[];
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function validateBar(bar: unknown, index: number): string[] {
  const errors: string[] = [];
  if (!isRecord(bar)) {
    errors.push(`bars[${index}]: not an object`);
    return errors;
  }
  const { time, open, high, low, close, volume } = bar;
  for (const [key, val] of [
    ["time", time],
    ["open", open],
    ["high", high],
    ["low", low],
    ["close", close],
    ["volume", volume],
  ] as const) {
    if (typeof val !== "number" || !Number.isFinite(val)) {
      errors.push(`bars[${index}].${key}: expected finite number`);
    }
  }
  if (typeof volume === "number" && Number.isFinite(volume) && volume < 0) {
    errors.push(`bars[${index}].volume: expected non-negative number`);
  }
  if (
    typeof high === "number" &&
    typeof low === "number" &&
    typeof open === "number" &&
    typeof close === "number" &&
    Number.isFinite(high) &&
    Number.isFinite(low) &&
    Number.isFinite(open) &&
    Number.isFinite(close)
  ) {
    if (high < low) errors.push(`bars[${index}]: high < low`);
    if (high < open || high < close) errors.push(`bars[${index}]: high below open/close`);
    if (low > open || low > close) errors.push(`bars[${index}]: low above open/close`);
  }
  return errors;
}

/** Structural + OHLC sanity checks for a parsed fixture document. */
export function validateFixtureDocument(doc: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(doc)) return ["root: expected object"];
  if (typeof doc.symbol !== "string" || !doc.symbol.trim()) {
    errors.push("symbol: required non-empty string");
  }
  if (typeof doc.interval !== "string" || !doc.interval.trim()) {
    errors.push("interval: required non-empty string");
  }
  if (!Array.isArray(doc.bars)) {
    errors.push("bars: expected array");
    return errors;
  }
  if (doc.bars.length === 0) errors.push("bars: empty");
  doc.bars.forEach((row, i) => errors.push(...validateBar(row, i)));
  let prev: number | undefined;
  for (let i = 0; i < doc.bars.length; i++) {
    const row = doc.bars[i];
    if (!isRecord(row) || typeof row.time !== "number" || !Number.isFinite(row.time)) continue;
    if (prev != null && row.time <= prev) {
      errors.push(`bars[${i}]: time not strictly increasing (t=${row.time}, prev=${prev})`);
    }
    prev = row.time;
  }
  return errors;
}
