import type { Bar } from "../data/ohlc";
import { isMarketOpen, marketCalendarFor, marketSessionKey } from "./marketCalendar.ts";

export type ProfileBin = {
  priceLow: number;
  priceHigh: number;
  priceMid: number;
  volume: number;
};

export type ProfileValueArea = {
  poc: number;
  vah: number;
  val: number;
};

/** POC plus ~70% value area (standard session VP summary). */
export function computeProfileValueArea(
  bins: ProfileBin[],
  valueAreaFraction = 0.7,
): ProfileValueArea | null {
  if (!bins.length) return null;
  const frac = Number.isFinite(valueAreaFraction)
    ? Math.max(0, Math.min(1, valueAreaFraction))
    : 0.7;
  let total = 0;
  let pocIdx = 0;
  let pocVol = -1;
  for (let i = 0; i < bins.length; i++) {
    const raw = bins[i]!.volume;
    const v = Number.isFinite(raw) && raw > 0 ? raw : 0;
    total += v;
    if (v > pocVol) {
      pocVol = v;
      pocIdx = i;
    }
  }
  if (!(total > 0)) return null;

  const volAt = (idx: number) => {
    const raw = bins[idx]!.volume;
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  };

  let lo = pocIdx;
  let hi = pocIdx;
  let acc = volAt(pocIdx);
  const target = total * frac;

  while (acc < target && (lo > 0 || hi < bins.length - 1)) {
    const volBelow = lo > 0 ? volAt(lo - 1) : -1;
    const volAbove = hi < bins.length - 1 ? volAt(hi + 1) : -1;
    if (volBelow >= volAbove && lo > 0) {
      lo -= 1;
      acc += volAt(lo);
    } else if (hi < bins.length - 1) {
      hi += 1;
      acc += volAt(hi);
    } else if (lo > 0) {
      lo -= 1;
      acc += volAt(lo);
    } else {
      break;
    }
  }

  const poc = bins[pocIdx]!.priceMid;
  const vah = bins[hi]!.priceHigh;
  const val = bins[lo]!.priceLow;
  return { poc, vah, val };
}

export type ProfileExportDoc = {
  meta: {
    symbol: string;
    sessionUtcDay: string;
    binCount: number;
    generatedAt: string;
  };
  bins: ProfileBin[];
};

/** UTC calendar day key for session bucketing (demo session = UTC day). */
export function utcDayKey(timeSec: number): string {
  if (!Number.isFinite(timeSec)) return "invalid";
  const d = new Date(timeSec * 1000);
  if (Number.isNaN(d.getTime())) return "invalid";
  return d.toISOString().slice(0, 10);
}

/** Bars belonging to the same market session as the last bar. */
export function barsInCurrentSession(bars: Bar[], symbol?: string): Bar[] {
  if (!bars.length) return [];
  if (!symbol) {
    const key = utcDayKey(bars[bars.length - 1]!.time as number);
    if (key === "invalid") return [];
    return bars.filter((b) => utcDayKey(b.time as number) === key);
  }
  const last = bars[bars.length - 1]!.time as number;
  const key = marketSessionKey(last, symbol);
  if (key === "invalid") return [];
  const same = bars.filter((b) => marketSessionKey(b.time as number, symbol) === key);
  if (marketCalendarFor(symbol) === "us-equity") {
    const regular = same.filter((b) => isMarketOpen(b.time as number, symbol));
    // Daily bars may be timestamped at midnight, outside regular intraday hours.
    if (regular.length) return regular;
  }
  return same;
}

/** Classic VP: distribute each bar's volume evenly across touched price bins. */
export function computeVolumeProfileBins(bars: Bar[], binCount = 24): ProfileBin[] {
  const count = Number.isFinite(binCount) ? Math.floor(binCount) : 0;
  if (!bars.length || count < 2) return [];
  let lo = Infinity;
  let hi = -Infinity;
  for (const b of bars) {
    if (!Number.isFinite(b.low) || !Number.isFinite(b.high)) continue;
    const barLo = Math.min(b.low, b.high);
    const barHi = Math.max(b.low, b.high);
    lo = Math.min(lo, barLo);
    hi = Math.max(hi, barHi);
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [];
  if (!(hi > lo)) {
    hi = lo + Math.max(Math.abs(lo) * 1e-6, 1e-8);
  }
  const step = (hi - lo) / count;
  if (!(step > 0) || !Number.isFinite(step)) return [];
  const vols = new Array<number>(count).fill(0);

  for (const b of bars) {
    const v = b.volume;
    if (!Number.isFinite(v) || !(v > 0)) continue;
    if (!Number.isFinite(b.low) || !Number.isFinite(b.high)) continue;
    const barLo = Math.min(b.low, b.high);
    const barHi = Math.max(b.low, b.high);
    const start = Math.max(0, Math.min(count - 1, Math.floor((barLo - lo) / step)));
    const end = Math.max(start, Math.min(count - 1, Math.floor((barHi - lo) / step)));
    const span = end - start + 1;
    const share = v / span;
    for (let i = start; i <= end; i++) vols[i] += share;
  }

  const bins: ProfileBin[] = [];
  for (let i = 0; i < count; i++) {
    const priceLow = lo + i * step;
    const priceHigh = i === count - 1 ? hi : lo + (i + 1) * step;
    bins.push({
      priceLow,
      priceHigh,
      priceMid: (priceLow + priceHigh) / 2,
      volume: vols[i]!,
    });
  }
  return bins;
}

export function sessionVolumeProfileBins(bars: Bar[], binCount = 24, symbol?: string): ProfileBin[] {
  return computeVolumeProfileBins(barsInCurrentSession(bars, symbol), binCount);
}

/** Bars whose unix time lies in [fromTime, toTime] inclusive. */
export function barsInTimeRange(bars: Bar[], fromTime: number, toTime: number): Bar[] {
  if (!Number.isFinite(fromTime) || !Number.isFinite(toTime)) return [];
  const lo = Math.min(fromTime, toTime);
  const hi = Math.max(fromTime, toTime);
  return bars.filter((b) => {
    const t = b.time as number;
    return Number.isFinite(t) && t >= lo && t <= hi;
  });
}

/** Bars from anchor time through the end of the series. */
export function barsFromAnchorTime(bars: Bar[], anchorTime: number): Bar[] {
  if (!Number.isFinite(anchorTime)) return [];
  return bars.filter((b) => Number.isFinite(b.time as number) && (b.time as number) >= anchorTime);
}

export function fixedRangeVolumeProfileBins(
  bars: Bar[],
  fromTime: number,
  toTime: number,
  binCount = 24,
): ProfileBin[] {
  const slice = barsInTimeRange(bars, fromTime, toTime);
  return computeVolumeProfileBins(slice, binCount);
}

export function anchoredVolumeProfileBins(
  bars: Bar[],
  anchorTime: number,
  binCount = 24,
): ProfileBin[] {
  return computeVolumeProfileBins(barsFromAnchorTime(bars, anchorTime), binCount);
}

export type VolumeProfileMode = "off" | "session" | "visible" | "fixed" | "anchored";

/** Select bars intersecting the current logical viewport, including partially visible bars. */
export function barsInVisibleLogicalRange(
  bars: Bar[],
  range: { from: number; to: number } | null | undefined,
): Bar[] {
  if (!bars.length || !range || !Number.isFinite(range.from) || !Number.isFinite(range.to)) {
    return [];
  }
  const lo = Math.min(range.from, range.to);
  const hi = Math.max(range.from, range.to);
  const first = Math.max(0, Math.ceil(lo - 0.5));
  const last = Math.min(bars.length - 1, Math.floor(hi + 0.5));
  if (last < first) return [];
  return bars.slice(first, last + 1);
}

export function visibleRangeVolumeProfileBins(
  bars: Bar[],
  range: { from: number; to: number } | null | undefined,
  binCount = 24,
): ProfileBin[] {
  return computeVolumeProfileBins(barsInVisibleLogicalRange(bars, range), binCount);
}

export function menuVolumeProfileBins(
  mode: VolumeProfileMode,
  bars: Bar[],
  fromTime?: number,
  toTime?: number,
  anchorTime?: number,
  binCount = 24,
  symbol?: string,
): ProfileBin[] {
  if (mode === "session") return sessionVolumeProfileBins(bars, binCount, symbol);
  if (mode === "fixed" && fromTime != null && toTime != null) {
    return fixedRangeVolumeProfileBins(bars, fromTime, toTime, binCount);
  }
  if (mode === "anchored" && anchorTime != null) {
    return anchoredVolumeProfileBins(bars, anchorTime, binCount);
  }
  return [];
}

export function profileBinsToJson(
  bins: ProfileBin[],
  meta: Omit<ProfileExportDoc["meta"], "binCount" | "generatedAt">,
): string {
  const doc: ProfileExportDoc = {
    meta: {
      ...meta,
      binCount: bins.length,
      generatedAt: new Date().toISOString(),
    },
    bins,
  };
  return JSON.stringify(doc, null, 2);
}

/** Host download — local file only, no server. */
export function downloadProfileBinsJson(
  bins: ProfileBin[],
  meta: Omit<ProfileExportDoc["meta"], "binCount" | "generatedAt">,
): void {
  if (typeof document === "undefined") return;
  const text = profileBinsToJson(bins, meta);
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slug = meta.sessionUtcDay.replace(/-/g, "");
  a.href = url;
  a.download = `lena-profile-${meta.symbol}-${slug}.json`;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}