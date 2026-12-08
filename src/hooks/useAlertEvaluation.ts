import { useEffect, useRef } from "react";
import type { Bar } from "../data/ohlc";
import {
  hydratePriceRuleLevels,
  patchAlertTriggered,
  saveDeskAlerts,
  type DeskAlert,
} from "../lib/alerts";
import { evaluateAlertRule } from "../lib/alertRules";
import { notifyLocalAlert, requestAlertNotificationPermission } from "../lib/alertNotify";

type Opts = {
  symbol: string;
  bars: Bar[];
  alerts: DeskAlert[];
  setAlerts: (next: DeskAlert[] | ((prev: DeskAlert[]) => DeskAlert[])) => void;
  live: boolean;
  onTriggered?: (alert: DeskAlert) => void;
};

/** Local-only cross evaluator — runs on the visible bar slice (replay-safe). */
export function useAlertEvaluation({ symbol, bars, alerts, setAlerts, live, onTriggered }: Opts) {
  const firedRef = useRef<Set<string>>(new Set());
  const hydratedRef = useRef(false);

  useEffect(() => {
    requestAlertNotificationPermission();
  }, []);

  useEffect(() => {
    if (!bars.length || hydratedRef.current) return;
    const last = bars[bars.length - 1]!.close;
    setAlerts((prev) => {
      const next = hydratePriceRuleLevels(prev, symbol, last);
      saveDeskAlerts(next);
      return next;
    });
    hydratedRef.current = true;
  }, [bars, symbol, setAlerts]);

  useEffect(() => {
    if (!live || bars.length < 2) return;
    const ctx = { symbol, bars };
    let changed = false;
    let next = alerts;
    for (const a of alerts) {
      if (a.enabled === false || a.status === "inactive" || !a.rule) continue;
      if (a.symbol !== symbol) continue;
      if (firedRef.current.has(a.id) || a.status === "triggered") continue;
      if (!evaluateAlertRule(a.rule, ctx)) continue;
      firedRef.current.add(a.id);
      notifyLocalAlert(a.title, a.line);
      onTriggered?.(a);
      next = patchAlertTriggered(next, a.id);
      changed = true;
    }
    if (changed) {
      saveDeskAlerts(next);
      setAlerts(next);
    }
  }, [alerts, bars, live, symbol, setAlerts, onTriggered]);
}