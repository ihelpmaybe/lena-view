import { intervalToSeconds } from "../data/ohlc";

/** Seconds until the next interval boundary from unix epoch (desk countdown chip). */
export function secondsUntilBarClose(nowSec: number, intervalSec: number): number {
  if (!Number.isFinite(nowSec) || !Number.isFinite(intervalSec) || intervalSec <= 0) return 0;
  const mod = ((nowSec % intervalSec) + intervalSec) % intervalSec;
  return mod === 0 ? 0 : intervalSec - mod;
}

export function barCloseCountdownForInterval(interval: string, nowMs = Date.now()): number {
  const step = intervalToSeconds(interval);
  return secondsUntilBarClose(Math.floor(nowMs / 1000), step);
}

export function formatBarCloseCountdown(secs: number): string {
  if (!Number.isFinite(secs)) return "0s";
  const s = Math.max(0, Math.floor(secs));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m > 0) return `${m}:${String(r).padStart(2, "0")}`;
  return `${s}s`;
}