import type { AlertRule } from "./alertRules";

export type AlertStatus = "armed" | "watching" | "inactive" | "triggered";

export type DeskAlert = {
  id: string;
  symbol: string;
  kind: "price_cross" | "indicator" | "drawing";
  title: string;
  status: AlertStatus;
  line: string;
  details: string;
  /** When false, evaluator skips. */
  enabled?: boolean;
  rule?: AlertRule;
  /** ISO time when last fired this session. */
  triggeredAt?: string;
};

const STORAGE_KEY = "lena-view.alerts.v1";

export function defaultDeskAlerts(): DeskAlert[] {
  return [
    {
      id: "btc_cross_prior_close",
      symbol: "BTCUSD",
      kind: "price_cross",
      title: "Price cross",
      status: "watching",
      enabled: true,
      line: "Cross above prior demo close +0.5%",
      details: "Local tab only — browser notification + beep. No cloud push.",
      rule: { type: "price_cross_above", level: 0 },
    },
    {
      id: "btc_rsi_70",
      symbol: "BTCUSD",
      kind: "indicator",
      title: "RSI (14)",
      status: "armed",
      enabled: true,
      line: "RSI crosses above 70",
      details: "Evaluated on the loaded bar series for this symbol.",
      rule: { type: "rsi_cross_above", period: 14, level: 70 },
    },
    {
      id: "eth_price_inactive",
      symbol: "ETHUSD",
      kind: "price_cross",
      title: "Price cross",
      status: "inactive",
      enabled: false,
      line: "Cross below support (disabled)",
      details: "Enable when ETHUSD is the active chart symbol.",
      rule: { type: "price_cross_below", level: 0 },
    },
    {
      id: "btc_channel",
      symbol: "BTCUSD",
      kind: "drawing",
      title: "Parallel channel",
      status: "inactive",
      enabled: false,
      line: "Break outside channel rails",
      details: "Stub evaluator — armed in UI; geometry break detection not wired yet.",
      rule: { type: "drawing_break" },
    },
  ];
}

function readStored(): DeskAlert[] | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed as DeskAlert[];
  } catch {
    return null;
  }
}

/** Load persisted alerts or seed defaults (then persist seeds). */
export function loadDeskAlerts(): DeskAlert[] {
  const stored = readStored();
  if (stored?.length) return stored;
  const seeded = defaultDeskAlerts();
  saveDeskAlerts(seeded);
  return seeded;
}

export function saveDeskAlerts(alerts: DeskAlert[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  } catch {
    /* quota */
  }
}

export function alertsForSymbol(alerts: DeskAlert[], symbol: string): DeskAlert[] {
  const mine = alerts.filter((a) => a.symbol === symbol);
  if (mine.length) return mine;
  return alerts.filter((a) => a.symbol === "BTCUSD");
}

export function statusLabel(status: AlertStatus): string {
  switch (status) {
    case "armed":
      return "Armed";
    case "watching":
      return "Watching";
    case "triggered":
      return "Triggered";
    default:
      return "Inactive";
  }
}

/** Sync demo price-cross level to the last close when still at placeholder 0. */
export function hydratePriceRuleLevels(alerts: DeskAlert[], symbol: string, lastClose: number): DeskAlert[] {
  if (!(lastClose > 0)) return alerts;
  return alerts.map((a) => {
    if (a.symbol !== symbol || !a.rule) return a;
    if (a.rule.type === "price_cross_above" && a.rule.level === 0) {
      const level = lastClose * 1.005;
      return {
        ...a,
        rule: { type: "price_cross_above", level },
        line: `Cross above ${level.toFixed(2)}`,
      };
    }
  if (a.rule.type === "price_cross_below" && a.rule.level === 0) {
      const level = lastClose * 0.995;
      return {
        ...a,
        rule: { type: "price_cross_below", level },
        line: `Cross below ${level.toFixed(2)}`,
      };
    }
    return a;
  });
}

export function patchAlertTriggered(alerts: DeskAlert[], id: string): DeskAlert[] {
  const now = new Date().toISOString();
  return alerts.map((a) =>
    a.id === id
      ? { ...a, status: "triggered" as const, triggeredAt: now }
      : a,
  );
}