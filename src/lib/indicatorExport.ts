/**
 * Optional CSV export of indicator values (session / host download).
 */
import type { ActiveIndicator } from "../chart/types.ts";
import type { Bar } from "../data/ohlc.ts";
import {
  atr,
  adx,
  awesomeOscillator,
  bollinger,
  cci,
  ema,
  fisherTransform,
  macd,
  mfi,
  obv,
  rsi,
  sma,
  stochastic,
  stochasticRsi,
  vwap,
  williamsR,
} from "./indicators.ts";

export type IndicatorSeriesCsv = {
  name: string;
  columns: string[];
  /** rows: time + numeric columns as strings */
  rows: string[][];
};

type Point = { time: Bar["time"]; value: number };

const PLAIN_NUMBER_RE = /^[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

function escapeCsvCell(raw: string): string {
  let cell = raw;
  if (FORMULA_PREFIX_RE.test(cell) && !PLAIN_NUMBER_RE.test(cell)) {
    cell = `'${cell}`;
  }
  if (/[",\r\n]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

function joinByTime(series: Record<string, Point[]>): { columns: string[]; rows: string[][] } {
  const keys = Object.keys(series);
  const map = new Map<number, Record<string, number>>();
  for (const key of keys) {
    for (const p of series[key]!) {
      if (!Number.isFinite(p.value)) continue;
      const t = p.time as number;
      if (!Number.isFinite(t)) continue;
      let row = map.get(t);
      if (!row) {
        row = Object.create(null) as Record<string, number>;
        map.set(t, row);
      }
      row[key] = p.value;
    }
  }
  const times = [...map.keys()].sort((a, b) => a - b);
  const rows = times.map((t) => {
    const row = map.get(t)!;
    return [String(t), ...keys.map((k) => (row[k] != null ? String(row[k]) : ""))];
  });
  return { columns: ["time", ...keys], rows };
}

/** Compute named indicator → columnar CSV payload (no DOM). */
export function indicatorValuesForCsv(bars: Bar[], ind: ActiveIndicator): IndicatorSeriesCsv | null {
  const name = ind.name;
  if (/^volume$/i.test(name)) return null;

  if (/bollinger/i.test(name)) {
    const bb = bollinger(bars, ind.period ?? 20, ind.stdDev ?? 2);
    const { columns, rows } = joinByTime({ upper: bb.upper, mid: bb.mid, lower: bb.lower });
    return { name, columns, rows };
  }
  if (/macd/i.test(name)) {
    const m = macd(bars, ind.period ?? 12, ind.period2 ?? 26, ind.signalPeriod ?? 9);
    const { columns, rows } = joinByTime({
      macd: m.macd,
      signal: m.signal,
      hist: m.hist.map((h) => ({ time: h.time, value: h.value })),
    });
    return { name, columns, rows };
  }
  if (/stochastic rsi/i.test(name)) {
    const st = stochasticRsi(bars, ind.period ?? 14, ind.signalPeriod ?? 14, ind.period2 ?? 3);
    const { columns, rows } = joinByTime({ k: st.k, d: st.d });
    return { name, columns, rows };
  }
  if (/^stochastic$/i.test(name)) {
    const st = stochastic(bars, ind.period ?? 14, ind.period2 ?? 3);
    const { columns, rows } = joinByTime({ k: st.k, d: st.d });
    return { name, columns, rows };
  }
  if (/^rsi$/i.test(name)) {
    const { columns, rows } = joinByTime({ rsi: rsi(bars, ind.period ?? 14) });
    return { name, columns, rows };
  }
  if (/^atr$/i.test(name)) {
    const { columns, rows } = joinByTime({ atr: atr(bars, ind.period ?? 14) });
    return { name, columns, rows };
  }
  if (/^adx$/i.test(name)) {
    const a = adx(bars, ind.period ?? 14);
    const { columns, rows } = joinByTime({ adx: a.adx, plusDi: a.plusDi, minusDi: a.minusDi });
    return { name, columns, rows };
  }
  if (/^cci$/i.test(name)) {
    const { columns, rows } = joinByTime({ cci: cci(bars, ind.period ?? 20) });
    return { name, columns, rows };
  }
  if (/^obv$/i.test(name)) {
    const { columns, rows } = joinByTime({ obv: obv(bars) });
    return { name, columns, rows };
  }
  if (/money flow|mfi/i.test(name)) {
    const { columns, rows } = joinByTime({ mfi: mfi(bars, ind.period ?? 14) });
    return { name, columns, rows };
  }
  if (/williams/i.test(name)) {
    const { columns, rows } = joinByTime({ willr: williamsR(bars, ind.period ?? 14) });
    return { name, columns, rows };
  }
  if (/fisher/i.test(name)) {
    const { columns, rows } = joinByTime({ fisher: fisherTransform(bars, ind.period ?? 9) });
    return { name, columns, rows };
  }
  if (/awesome/i.test(name)) {
    const { columns, rows } = joinByTime({ ao: awesomeOscillator(bars) });
    return { name, columns, rows };
  }
  if (/^vwap$/i.test(name)) {
    const { columns, rows } = joinByTime({ vwap: vwap(bars) });
    return { name, columns, rows };
  }
  if (/ema/i.test(name)) {
    const { columns, rows } = joinByTime({ ema: ema(bars, ind.period ?? 14) });
    return { name, columns, rows };
  }
  if (/sma|moving average/i.test(name)) {
    const { columns, rows } = joinByTime({ sma: sma(bars, ind.period ?? 14) });
    return { name, columns, rows };
  }
  return null;
}

export function indicatorSeriesToCsvText(payload: IndicatorSeriesCsv): string {
  const header = payload.columns.map(escapeCsvCell).join(",");
  const body = payload.rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
  return `${header}\n${body}\n`;
}

/** Build one CSV document for every exportable active indicator (separated by blank line + name comment). */
export function exportIndicatorsCsv(bars: Bar[], indicators: ActiveIndicator[]): string {
  const chunks: string[] = [];
  for (const ind of indicators) {
    const payload = indicatorValuesForCsv(bars, ind);
    if (!payload) continue;
    const safeName = payload.name.replace(/[\r\n]+/g, " ").trim();
    chunks.push(`# ${safeName}\n${indicatorSeriesToCsvText(payload).trimEnd()}`);
  }
  return chunks.join("\n\n") + (chunks.length ? "\n" : "");
}
