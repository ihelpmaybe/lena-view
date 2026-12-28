/**
 * CSV → BarFeed — local file / drop-zone import (no remote fetch).
 */
import type { UTCTimestamp } from "../chart/canvasChart";
import type { Bar } from "../data/ohlc";
import type { BarFeed } from "../feeds/types";
import { filterBarsByRange } from "../feeds/range.ts";

export type CsvParseResult = {
  bars: Bar[];
  rowCount: number;
  skipped: number;
};

const HEADER_ALIASES: Record<string, keyof Omit<Bar, "time" | "preserveTime"> | "time"> = {
  time: "time",
  timestamp: "time",
  date: "time",
  datetime: "time",
  t: "time",
  open: "open",
  o: "open",
  high: "high",
  h: "high",
  low: "low",
  l: "low",
  close: "close",
  c: "close",
  volume: "volume",
  vol: "volume",
  v: "volume",
};

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
      continue;
    }
    if (ch === "," && !inQ) {
      out.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function parseFiniteCell(raw: string | undefined): number | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function parseTimeCell(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (Number.isFinite(n) && n > 0) {
    // ms vs seconds
    return n > 1e12 ? Math.floor(n / 1000) : Math.floor(n);
  }
  const ms = Date.parse(trimmed);
  if (Number.isFinite(ms)) return Math.floor(ms / 1000);
  return null;
}

/** Parse OHLC CSV (header optional). Columns: time,open,high,low,close[,volume]. */
export function parseOhlcCsv(text: string): CsvParseResult {
  if (typeof text !== "string" || !text.trim()) return { bars: [], rowCount: 0, skipped: 0 };
  const cleanText = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  if (!lines.length) return { bars: [], rowCount: 0, skipped: 0 };

  let start = 0;
  let map = {
    time: 0,
    open: 1,
    high: 2,
    low: 3,
    close: 4,
    volume: 5,
  };
  const first = splitCsvLine(lines[0]!);
  const lower = first.map((c) => c.toLowerCase());
  if (lower.some((c) => Object.prototype.hasOwnProperty.call(HEADER_ALIASES, c))) {
    start = 1;
    const idx: Partial<typeof map> = {};
    lower.forEach((c, i) => {
      const key = Object.prototype.hasOwnProperty.call(HEADER_ALIASES, c)
        ? HEADER_ALIASES[c]
        : undefined;
      if (key) idx[key] = i;
    });
    map = {
      time: idx.time ?? 0,
      open: idx.open ?? 1,
      high: idx.high ?? 2,
      low: idx.low ?? 3,
      close: idx.close ?? 4,
      volume: idx.volume ?? -1,
    };
  }

  const byTime = new Map<number, Bar>();
  let skipped = 0;
  for (let i = start; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]!);
    const t = parseTimeCell(cols[map.time] ?? "");
    const open = parseFiniteCell(cols[map.open]);
    const high = parseFiniteCell(cols[map.high]);
    const low = parseFiniteCell(cols[map.low]);
    const close = parseFiniteCell(cols[map.close]);
    const rawVol = map.volume >= 0 ? parseFiniteCell(cols[map.volume]) : null;
    if (
      t == null ||
      open == null ||
      high == null ||
      low == null ||
      close == null
    ) {
      skipped++;
      continue;
    }
    byTime.set(t, {
      time: t as UTCTimestamp,
      open,
      high: Math.max(open, high, low, close),
      low: Math.min(open, high, low, close),
      close,
      volume: rawVol != null && rawVol >= 0 ? rawVol : 0,
    });
  }
  const bars = [...byTime.values()].sort((a, b) => (a.time as number) - (b.time as number));
  return { bars, rowCount: lines.length - start, skipped };
}

/** Fixed-series BarFeed from already-parsed bars, filtered to the requested range. */
export function createCsvBarFeed(bars: Bar[]): BarFeed {
  const snapshot = bars.slice();
  return async (request) => filterBarsByRange(snapshot, request?.from, request?.to).slice();
}
