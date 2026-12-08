import { alertsForSymbol, statusLabel, type DeskAlert } from "../../lib/alerts";
import type { AlertLogEntry } from "../../lib/alertLog";
import { PeerCard } from "../PeerCard";
import { AlertLogPanel } from "./AlertLogPanel";

type Props = {
  symbol: string;
  alerts: DeskAlert[];
  alertLog: AlertLogEntry[];
  onClearLog: () => void;
};

export function AlertsPanel({ symbol, alerts, alertLog, onClearLog }: Props) {
  const rows = alertsForSymbol(alerts, symbol);

  return (
    <div className="alert-panel-stack">
      <div className="alert-list peer-grid">
        {rows.map((a) => (
          <PeerCard
            key={a.id}
            className="alert-item"
            title={a.title}
            status={statusLabel(a.status)}
            line={a.line}
            details={a.details}
          />
        ))}
        {rows.length === 0 && (
          <p style={{ color: "var(--lena-muted)", fontSize: 12, margin: 0 }}>
            No alerts for {symbol}. Fixtures load on first open — still local-only.
          </p>
        )}
        <p style={{ color: "var(--lena-muted)", fontSize: 11, margin: "8px 0 0" }}>
          Local-only: browser tab + optional notification. No cloud push. Drag the right
          scale strip to place a price-line alert.
        </p>
      </div>
      <AlertLogPanel entries={alertLog} onClear={onClearLog} />
    </div>
  );
}