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
