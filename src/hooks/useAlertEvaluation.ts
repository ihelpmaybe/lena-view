import { useEffect, useRef } from "react";
import type { Bar } from "../data/ohlc";
import type { Drawing } from "../chart/types";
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
  drawings?: readonly Drawing[];
  setAlerts: (next: DeskAlert[] | ((prev: DeskAlert[]) => DeskAlert[])) => void;
  live: boolean;
  onTriggered?: (alert: DeskAlert) => void;
};

let notificationPermissionRequested = false;

/** Local-only cross evaluator — runs on the visible bar slice (replay-safe). */
export function useAlertEvaluation({ symbol, bars, alerts, drawings, setAlerts, live, onTriggered }: Opts) {
  const firedRef = useRef<Set<string>>(new Set());
  const hydratedSymbolsRef = useRef<Set<string>>(new Set());
  const onTriggeredRef = useRef(onTriggered);
  onTriggeredRef.current = onTriggered;

  useEffect(() => {
    if (notificationPermissionRequested) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    notificationPermissionRequested = true;
    requestAlertNotificationPermission();
  }, []);

  useEffect(() => {
    if (!bars.length || hydratedSymbolsRef.current.has(symbol)) return;
    const last = bars[bars.length - 1]!.close;
    if (!Number.isFinite(last) || !(last > 0)) return;
    hydratedSymbolsRef.current.add(symbol);
    setAlerts((prev) => {
      const next = hydratePriceRuleLevels(prev, symbol, last);
      return next === prev ? prev : next;
    });
  }, [bars, symbol, setAlerts]);

  useEffect(() => {
    // Prune deleted or re-armed alerts so firedRef never leaks or blocks re-arm.
    const liveById = new Map(alerts.map((a) => [a.id, a]));
    for (const id of firedRef.current) {
      const cur = liveById.get(id);
      if (!cur || cur.status !== "triggered" || cur.enabled === false) {
        firedRef.current.delete(id);
      }
    }

    if (!live || bars.length < 2) return;
    const ctx = { symbol, bars, drawings };
    const triggered: DeskAlert[] = [];
    for (const a of alerts) {
      if (a.enabled === false || a.status === "inactive" || !a.rule) continue;
      if (a.symbol !== symbol) continue;
      if (firedRef.current.has(a.id) || a.status === "triggered") continue;
      if (!evaluateAlertRule(a.rule, ctx)) continue;
      firedRef.current.add(a.id);
      triggered.push(a);
    }
    if (!triggered.length) return;

    const triggeredIds = new Set(triggered.map((a) => a.id));
    setAlerts((prev) => {
      let updated = prev;
      for (const id of triggeredIds) {
        const cur = updated.find((x) => x.id === id);
        // Guard against delete or disable racing with evaluation.
        if (!cur || cur.enabled === false || cur.status === "inactive") continue;
        updated = patchAlertTriggered(updated, id);
      }
      return updated;
    });

    for (const a of triggered) {
      try {
        notifyLocalAlert(a.title, a.line);
      } catch {
        /* ignore audio/notification host failures */
      }
      onTriggeredRef.current?.(a);
    }
  }, [alerts, bars, drawings, live, symbol, setAlerts]);
}
