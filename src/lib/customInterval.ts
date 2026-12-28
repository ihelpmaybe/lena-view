/**
 * Parse a custom interval from the interval menu.
 * Accepts `mm:ss` (minutes:seconds), or compact forms like `90s`, `2m`, `1H`.
 */

export function parseCustomIntervalInput(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;

  const colon = /^(\d{1,4}):([0-5]?\d)$/.exec(t);
  if (colon) {
    const minutes = Number(colon[1]);
    const seconds = Number(colon[2]);
    const total = minutes * 60 + seconds;
    if (!(total > 0)) return null;
    return secondsToIntervalId(total);
  }

  if (/^\d+[smHdDwWM]$/.test(t)) {
    const n = Number(t.slice(0, -1));
    return n > 0 ? t : null;
  }

  const spaced = /^(\d+)\s*(s|m|h|d|w)$/i.exec(t);
  if (spaced) {
    const n = Number(spaced[1]);
    if (!(n > 0)) return null;
    const u = spaced[2]!.toLowerCase();
    if (u === "h") return `${n}H`;
    if (u === "d") return `${n}D`;
    if (u === "w") return `${n}W`;
    return `${n}${u}`;
  }

  return null;
}

function secondsToIntervalId(totalSec: number): string {
  if (totalSec < 60) return `${totalSec}s`;
  if (totalSec % 3600 === 0) return `${totalSec / 3600}H`;
  if (totalSec % 60 === 0) return `${totalSec / 60}m`;
  return `${totalSec}s`;
}

export function customIntervalLabel(id: string): string {
  const colonish = /^(\d+)s$/.exec(id);
  if (colonish) {
    const sec = Number(colonish[1]);
    if (sec >= 60 && sec % 60 !== 0) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m}:${String(s).padStart(2, "0")}`;
    }
  }
  return id;
}

const CUSTOM_INTERVALS_KEY = "lena-view.custom-intervals.v1";
const MAX_CUSTOM_SECONDS = 7 * 24 * 60 * 60;

export type CustomTimeInterval = `${number}s` | `${number}m`;

/** Validate separate minute and second inputs. Blank fields count as zero. */
export function customIntervalFromParts(minutes: string, seconds: string): CustomTimeInterval | null {
  const m = minutes.trim() || "0";
  const s = seconds.trim() || "0";
  if (!/^\d+$/.test(m) || !/^\d+$/.test(s)) return null;
  const min = Number(m);
  const sec = Number(s);
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(sec) || sec > 59) return null;
  const total = min * 60 + sec;
  if (total < 1 || total > MAX_CUSTOM_SECONDS) return null;
  return total % 60 === 0 ? `${total / 60}m` : `${total}s`;
}

export function loadCustomIntervals(): CustomTimeInterval[] {
  try {
    const raw = localStorage.getItem(CUSTOM_INTERVALS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: CustomTimeInterval[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const match = /^([1-9]\d*)([sm])$/.exec(item);
      if (!match) continue;
      const total = Number(match[1]) * (match[2] === "m" ? 60 : 1);
      const valid = customIntervalFromParts(String(Math.floor(total / 60)), String(total % 60));
      if (valid && !out.includes(valid)) out.push(valid);
      if (out.length >= 8) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function storeCustomIntervals(intervals: CustomTimeInterval[]): boolean {
  try {
    localStorage.setItem(CUSTOM_INTERVALS_KEY, JSON.stringify(intervals.slice(0, 8)));
    return true;
  } catch {
    return false;
  }
}
