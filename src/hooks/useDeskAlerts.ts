import { useCallback, useEffect, useRef, useState } from "react";
import {
  appendAlertLog,
  clearAlertLog,
  loadAlertLog,
  type AlertLogEntry,
} from "../lib/alertLog";
import {
  defaultDeskAlerts,
  loadDeskAlerts,
  saveDeskAlerts,
  type DeskAlert,
} from "../lib/alerts";
import { safeStorageRead, safeStorageWrite, type RightTab } from "./deskTypes";

type Opts = {
  mainSymbol: string;
  setRightTab: (tab: RightTab) => void;
  setRightOpen: (open: boolean) => void;
};

/**
 * Alerts + alert trigger log with pure updaters and safe localStorage persistence.
 */
export function useDeskAlerts({ mainSymbol, setRightTab, setRightOpen }: Opts) {
  const [alerts, setAlerts] = useState<DeskAlert[]>(() =>
    safeStorageRead(() => loadDeskAlerts(), defaultDeskAlerts()),
  );
  const [alertLog, setAlertLog] = useState<AlertLogEntry[]>(() =>
    safeStorageRead(() => loadAlertLog(), []),
  );
  const didMountRef = useRef(false);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    safeStorageWrite(() => saveDeskAlerts(alerts));
  }, [alerts]);

  const addPriceAlert = useCallback(
    (level: number, direction: "above" | "below" = "above") => {
      if (!Number.isFinite(level) || level <= 0) return;
      const id = `price_drag_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const ruleType = direction === "below" ? "price_cross_below" : "price_cross_above";
      const row: DeskAlert = {
        id,
        symbol: mainSymbol,
        kind: "price_cross",
        title: "Price line",
        status: "watching",
        enabled: true,
        line: `Cross ${direction} ${level.toPrecision(6)}`,
        details: "Local tab only — browser notification + optional sound.",
        rule: { type: ruleType, level },
      };
      setAlerts((prev) => [row, ...prev]);
      setRightTab("alerts");
      setRightOpen(true);
    },
    [mainSymbol, setRightOpen, setRightTab],
  );

  const addPriceLineAlert = useCallback(
    (level: number) => {
      addPriceAlert(level, "above");
    },
    [addPriceAlert],
  );

  const toggleAlertEnabled = useCallback((id: string) => {
    setAlerts((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const nextEnabled = a.enabled === false || a.status === "inactive";
        return {
          ...a,
          enabled: nextEnabled,
          status: nextEnabled ? "watching" : "inactive",
        };
      }),
    );
  }, []);

  const removeAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const pushAlertLog = useCallback(
    (entry: Omit<AlertLogEntry, "id" | "at"> & { at?: string }) => {
      const persisted = safeStorageRead(() => appendAlertLog(entry), null);
      if (persisted) {
        setAlertLog(persisted);
        return;
      }
      const fallbackRow: AlertLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        at: entry.at ?? new Date().toISOString(),
        alertId: entry.alertId,
        symbol: entry.symbol,
        title: entry.title,
        line: entry.line,
      };
      setAlertLog((prev) => [fallbackRow, ...prev].slice(0, 200));
    },
    [],
  );

  const wipeAlertLog = useCallback(() => {
    safeStorageWrite(() => {
      clearAlertLog();
    });
    setAlertLog([]);
  }, []);

  return {
    alerts,
    setAlerts,
    addPriceAlert,
    addPriceLineAlert,
    toggleAlertEnabled,
    removeAlert,
    alertLog,
    pushAlertLog,
    wipeAlertLog,
  };
}
