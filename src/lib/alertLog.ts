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
    return Array.isArray(v) ? (v as AlertLogEntry[]) : [];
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
