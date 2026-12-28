import type { AlertRule } from "./alertRules.ts";
import { fmtPrice } from "./format.ts";
import { sanitizePriceCrossGroup } from "./priceCrossConditions.ts";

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
      details: "Triggers when the closing price crosses a visible drawing or exits a channel.",
      rule: { type: "drawing_break" },
    },
  ];
}

const VALID_KINDS = new Set<DeskAlert["kind"]>(["price_cross", "indicator", "drawing"]);
const VALID_STATUSES = new Set<AlertStatus>(["armed", "watching", "inactive", "triggered"]);

function sanitizeAlertRule(raw: unknown): AlertRule | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  if (r.type === "price_cross_group") return sanitizePriceCrossGroup(r);
  if (r.type === "price_cross_above" || r.type === "price_cross_below") {
    if (typeof r.level !== "number" || !Number.isFinite(r.level)) return undefined;
    return { type: r.type, level: r.level };
  }
  if (r.type === "rsi_cross_above" || r.type === "rsi_cross_below") {
    if (
      typeof r.period !== "number" ||
      !Number.isFinite(r.period) ||
      typeof r.level !== "number" ||
      !Number.isFinite(r.level)
    ) {
      return undefined;
    }
    return { type: r.type, period: r.period, level: r.level };
  }
  if (r.type === "drawing_break") {
    return typeof r.drawingId === "string"
      ? { type: "drawing_break", drawingId: r.drawingId }
      : { type: "drawing_break" };
  }
  return undefined;
}

function sanitizeDeskAlert(raw: unknown): DeskAlert | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const a = raw as Record<string, unknown>;
  if (
    typeof a.id !== "string" ||
    !a.id ||
    typeof a.symbol !== "string" ||
    typeof a.title !== "string" ||
    typeof a.line !== "string" ||
    typeof a.details !== "string" ||
    typeof a.kind !== "string" ||
    !VALID_KINDS.has(a.kind as DeskAlert["kind"]) ||
    typeof a.status !== "string" ||
    !VALID_STATUSES.has(a.status as AlertStatus)
  ) {
    return null;
  }
  const clean: DeskAlert = {
    id: a.id,
    symbol: a.symbol,
    kind: a.kind as DeskAlert["kind"],
    title: a.title,
    status: a.status as AlertStatus,
    line: a.line,
    details: a.details,
  };
  if (typeof a.enabled === "boolean") clean.enabled = a.enabled;
  const rule = sanitizeAlertRule(a.rule);
  if (rule) clean.rule = rule;
  if (typeof a.triggeredAt === "string") clean.triggeredAt = a.triggeredAt;
  return clean;
}

function readStored(): DeskAlert[] | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const valid = parsed.map(sanitizeDeskAlert).filter((x): x is DeskAlert => x !== null);
    return valid.length ? valid : null;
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
  return alerts.filter((a) => a.symbol === symbol);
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
  if (!Number.isFinite(lastClose) || !(lastClose > 0)) return alerts;
  return alerts.map((a) => {
    if (a.symbol !== symbol || !a.rule) return a;
    if (a.rule.type === "price_cross_above" && a.rule.level === 0) {
      const level = lastClose * 1.005;
      return {
        ...a,
        rule: { type: "price_cross_above", level },
        line: `Cross above ${fmtPrice(level)}`,
      };
    }
    if (a.rule.type === "price_cross_below" && a.rule.level === 0) {
      const level = lastClose * 0.995;
      return {
        ...a,
        rule: { type: "price_cross_below", level },
        line: `Cross below ${fmtPrice(level)}`,
      };
    }
    return a;
  });
}

export function patchAlertTriggered(alerts: DeskAlert[], id: string): DeskAlert[] {
  const now = new Date().toISOString();
  return alerts.map((a) => {
    if (a.id !== id) return a;
    if (a.status === "triggered" && a.triggeredAt) return a;
    return { ...a, status: "triggered" as const, triggeredAt: now };
  });
}