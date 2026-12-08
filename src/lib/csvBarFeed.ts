/**
 * CSV → BarFeed — local file / drop-zone import (no remote fetch).
 */
import type { UTCTimestamp } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import type { BarFeed } from "../feeds/types";

export type CsvParseResult = {
  bars: Bar[];
  rowCount: number;
  skipped: number;
};

const HEADER_ALIASES: Record<string, keyof Omit<Bar, "time"> | "time"> = {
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
      inQ = !inQ;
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

function parseTimeCell(raw: string): number | null {
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) {
    // ms vs seconds
    return n > 1e12 ? Math.floor(n / 1000) : Math.floor(n);
  }
  const ms = Date.parse(raw);
  if (!Number.isNaN(ms)) return Math.floor(ms / 1000);
  return null;
}

/** Parse OHLC CSV (header optional). Columns: time,open,high,low,close[,volume]. */
export function parseOhlcCsv(text: string): CsvParseResult {
  const lines = text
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
  if (lower.some((c) => HEADER_ALIASES[c] != null)) {
    start = 1;
    const idx: Partial<typeof map> = {};
    lower.forEach((c, i) => {
      const key = HEADER_ALIASES[c];
      if (key) idx[key] = i;
    });
    map = {
      time: idx.time ?? 0,
      open: idx.open ?? 1,
      high: idx.high ?? 2,
      low: idx.low ?? 3,
      close: idx.close ?? 4,
      volume: idx.volume ?? 5,
    };
  }

  const bars: Bar[] = [];
  let skipped = 0;
  for (let i = start; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]!);
    const t = parseTimeCell(cols[map.time] ?? "");
    const open = Number(cols[map.open]);
    const high = Number(cols[map.high]);
    const low = Number(cols[map.low]);
    const close = Number(cols[map.close]);
    const volume = Number(cols[map.volume] ?? 0);
    if (
      t == null ||
      ![open, high, low, close].every((x) => Number.isFinite(x))
    ) {
      skipped++;
      continue;
    }
    bars.push({
      time: t as UTCTimestamp,
      open,
      high,
      low,
      close,
      volume: Number.isFinite(volume) ? volume : 0,
    });
  }
  bars.sort((a, b) => (a.time as number) - (b.time as number));
  return { bars, rowCount: lines.length - start, skipped };
}

/** Fixed-series BarFeed from already-parsed bars (ignores request range). */
export function createCsvBarFeed(bars: Bar[]): BarFeed {
  const snapshot = bars.slice();
  return async () => snapshot.slice();
}
