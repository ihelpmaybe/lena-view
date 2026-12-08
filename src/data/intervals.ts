/**
 * Canonical interval → seconds remap (desk + BarFeed + fixtures).
 */

export const INTERVAL_SECONDS = {
  "1s": 1,
  "5s": 5,
  "15s": 15,
  "30s": 30,
  "1m": 60,
  "3m": 180,
  "5m": 300,
  "15m": 900,
  "30m": 1800,
  "45m": 2700,
  "1H": 3600,
  "2H": 7200,
  "3H": 10800,
  "4H": 14400,
  "6H": 21600,
  "8H": 28800,
  "12H": 43200,
  "1D": 86400,
  "3D": 259200,
  "1W": 604800,
  "1M": 2_592_000,
  "3M": 7_776_000,
  "6M": 15_552_000,
  "12M": 31_536_000,
} as const;

export type KnownInterval = keyof typeof INTERVAL_SECONDS;

export function intervalToSeconds(interval: string): number {
  if (interval in INTERVAL_SECONDS) {
    return INTERVAL_SECONDS[interval as KnownInterval];
  }
  const m = /^(\d+)([smHdDwWM])$/.exec(interval);
  if (!m) return 3600;
  const n = Number(m[1]);
  switch (m[2]) {
    case "s":
      return n;
    case "m":
      return n * 60;
    case "H":
    case "h":
      return n * 3600;
    case "D":
    case "d":
      return n * 86400;
    case "W":
    case "w":
      return n * 604800;
    case "M":
      return n * 2_592_000;
    default:
      return 3600;
  }
}

export function listKnownIntervals(): KnownInterval[] {
  return Object.keys(INTERVAL_SECONDS) as KnownInterval[];
}
