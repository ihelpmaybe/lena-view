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

  const addPriceLineAlert = useCallback(
    (level: number) => {
      if (!Number.isFinite(level)) return;
      const id = `price_drag_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const row: DeskAlert = {
        id,
        symbol: mainSymbol,
        kind: "price_cross",
        title: "Price line",
        status: "watching",
        enabled: true,
        line: `Cross ${level.toPrecision(6)}`,
        details: "Created by dragging the price scale strip. Local tab only.",
        rule: { type: "price_cross_above", level },
      };
      setAlerts((prev) => [row, ...prev]);
      setRightTab("alerts");
      setRightOpen(true);
    },
    [mainSymbol, setRightOpen, setRightTab],
  );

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
    addPriceLineAlert,
    alertLog,
    pushAlertLog,
    wipeAlertLog,
  };
}
