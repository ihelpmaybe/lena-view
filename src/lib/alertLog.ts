/**
 * Local alert trigger history (session + localStorage). No cloud.
 */
export type AlertLogEntry = {
  id: string;
  at: string;
  alertId: string;
  symbol: string;
  title: string;
  line: string;
};

const STORAGE_KEY = "lena-view.alert-log.v1";
const MAX = 200;

function read(): AlertLogEntry[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return [];
    const out: AlertLogEntry[] = [];
    for (const item of v) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const e = item as Record<string, unknown>;
      if (
        typeof e.id === "string" &&
        typeof e.at === "string" &&
        typeof e.alertId === "string" &&
        typeof e.symbol === "string" &&
        typeof e.title === "string" &&
        typeof e.line === "string"
      ) {
        out.push({
          id: e.id,
          at: e.at,
          alertId: e.alertId,
          symbol: e.symbol,
          title: e.title,
          line: e.line,
        });
      }
      if (out.length >= MAX) break;
    }
    return out;
  } catch {
    return [];
  }
}

function write(entries: AlertLogEntry[]) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX)));
  } catch {
    /* quota */
  }
}

export function loadAlertLog(): AlertLogEntry[] {
  return read();
}

export function appendAlertLog(entry: Omit<AlertLogEntry, "id" | "at"> & { at?: string }): AlertLogEntry[] {
  const row: AlertLogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: entry.at ?? new Date().toISOString(),
    alertId: entry.alertId,
    symbol: entry.symbol,
    title: entry.title,
    line: entry.line,
  };
  const next = [row, ...read()].slice(0, MAX);
  write(next);
  return next;
}

export function clearAlertLog(): AlertLogEntry[] {
  write([]);
  return [];
}
