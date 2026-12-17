import { useEffect, useRef } from "react";
import type { Bar } from "../data/ohlc";
import {
  hydratePriceRuleLevels,
  patchAlertTriggered,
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
  const hydratedSymbolsRef = useRef<Set<string>>(new Set());
  const onTriggeredRef = useRef(onTriggered);
  onTriggeredRef.current = onTriggered;

  useEffect(() => {
    requestAlertNotificationPermission();
  }, []);

  useEffect(() => {
    if (!bars.length || hydratedSymbolsRef.current.has(symbol)) return;
    const last = bars[bars.length - 1]!.close;
    if (!(last > 0)) return;
    hydratedSymbolsRef.current.add(symbol);
    setAlerts((prev) => {
      const next = hydratePriceRuleLevels(prev, symbol, last);
      return next === prev ? prev : next;
    });
  }, [bars, symbol, setAlerts]);

  useEffect(() => {
    if (!live || bars.length < 2) return;
    const ctx = { symbol, bars };
    let changed = false;
    let next = alerts;
    for (const a of alerts) {
      if (a.status !== "triggered" && firedRef.current.has(a.id)) {
        firedRef.current.delete(a.id);
      }
      if (a.enabled === false || a.status === "inactive" || !a.rule) continue;
      if (a.symbol !== symbol) continue;
      if (firedRef.current.has(a.id) || a.status === "triggered") continue;
      if (!evaluateAlertRule(a.rule, ctx)) continue;
      firedRef.current.add(a.id);
      notifyLocalAlert(a.title, a.line);
      onTriggeredRef.current?.(a);
      next = patchAlertTriggered(next, a.id);
      changed = true;
    }
    if (changed) {
      setAlerts(next);
    }
  }, [alerts, bars, live, symbol, setAlerts]);
}
