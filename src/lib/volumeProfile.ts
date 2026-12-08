import type { Bar } from "../data/ohlc";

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
  let total = 0;
  let pocIdx = 0;
  let pocVol = -1;
  for (let i = 0; i < bins.length; i++) {
    const v = bins[i]!.volume;
    total += v;
    if (v > pocVol) {
      pocVol = v;
      pocIdx = i;
    }
  }
  if (!(total > 0)) return null;

  let lo = pocIdx;
  let hi = pocIdx;
  let acc = bins[pocIdx]!.volume;
  const target = total * valueAreaFraction;

  while (acc < target && (lo > 0 || hi < bins.length - 1)) {
    const volBelow = lo > 0 ? bins[lo - 1]!.volume : -1;
    const volAbove = hi < bins.length - 1 ? bins[hi + 1]!.volume : -1;
    if (volBelow >= volAbove && lo > 0) {
      lo -= 1;
      acc += bins[lo]!.volume;
    } else if (hi < bins.length - 1) {
      hi += 1;
      acc += bins[hi]!.volume;
    } else if (lo > 0) {
      lo -= 1;
      acc += bins[lo]!.volume;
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
  const d = new Date(timeSec * 1000);
  return d.toISOString().slice(0, 10);
}

/** Bars belonging to the same UTC session as the last bar. */
export function barsInCurrentSession(bars: Bar[]): Bar[] {
  if (!bars.length) return [];
  const key = utcDayKey(bars[bars.length - 1]!.time as number);
  return bars.filter((b) => utcDayKey(b.time as number) === key);
}

/** Classic VP: distribute each bar's volume evenly across touched price bins. */
export function computeVolumeProfileBins(bars: Bar[], binCount = 24): ProfileBin[] {
  if (!bars.length || binCount < 2) return [];
  let lo = Infinity;
  let hi = -Infinity;
  for (const b of bars) {
    lo = Math.min(lo, b.low);
    hi = Math.max(hi, b.high);
  }
  if (!(hi > lo)) {
    hi = lo + 1e-8;
  }
  const step = (hi - lo) / binCount;
  const vols = new Array<number>(binCount).fill(0);

  for (const b of bars) {
    const v = b.volume;
    if (!(v > 0)) continue;
    const start = Math.max(0, Math.floor((b.low - lo) / step));
    const end = Math.min(binCount - 1, Math.floor((b.high - lo) / step));
    const span = end - start + 1;
    const share = v / span;
    for (let i = start; i <= end; i++) vols[i] += share;
  }

  const bins: ProfileBin[] = [];
  for (let i = 0; i < binCount; i++) {
    const priceLow = lo + i * step;
    const priceHigh = i === binCount - 1 ? hi : lo + (i + 1) * step;
    bins.push({
      priceLow,
      priceHigh,
      priceMid: (priceLow + priceHigh) / 2,
      volume: vols[i]!,
    });
  }
  return bins;
}

export function sessionVolumeProfileBins(bars: Bar[], binCount = 24): ProfileBin[] {
  return computeVolumeProfileBins(barsInCurrentSession(bars), binCount);
}

/** Bars whose unix time lies in [fromTime, toTime] inclusive. */
export function barsInTimeRange(bars: Bar[], fromTime: number, toTime: number): Bar[] {
  const lo = Math.min(fromTime, toTime);
  const hi = Math.max(fromTime, toTime);
  return bars.filter((b) => {
    const t = b.time as number;
    return t >= lo && t <= hi;
  });
}

/** Bars from anchor time through the end of the series. */
export function barsFromAnchorTime(bars: Bar[], anchorTime: number): Bar[] {
  return bars.filter((b) => (b.time as number) >= anchorTime);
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

export type VolumeProfileMode = "off" | "session" | "fixed" | "anchored";

export function menuVolumeProfileBins(
  mode: VolumeProfileMode,
  bars: Bar[],
  fromTime?: number,
  toTime?: number,
  anchorTime?: number,
  binCount = 24,
): ProfileBin[] {
  if (mode === "session") return sessionVolumeProfileBins(bars, binCount);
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