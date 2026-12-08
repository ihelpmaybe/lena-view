import { intervalToSeconds } from "../data/ohlc";

/** Seconds until the next interval boundary from unix epoch (desk countdown chip). */
export function secondsUntilBarClose(nowSec: number, intervalSec: number): number {
  if (intervalSec <= 0) return 0;
  const rem = intervalSec - (nowSec % intervalSec);
  return rem === intervalSec ? 0 : rem;
}

export function barCloseCountdownForInterval(interval: string, nowMs = Date.now()): number {
  const step = intervalToSeconds(interval);
  return secondsUntilBarClose(Math.floor(nowMs / 1000), step);
}

export function formatBarCloseCountdown(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m > 0) return `${m}:${String(r).padStart(2, "0")}`;
  return `${s}s`;
}