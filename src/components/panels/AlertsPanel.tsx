import { useEffect, useState, type FormEvent } from "react";
import { alertsForSymbol, statusLabel, type DeskAlert } from "../../lib/alerts";
import type { AlertLogEntry } from "../../lib/alertLog";
import { PeerCard } from "../PeerCard";
import { AlertLogPanel } from "./AlertLogPanel";
import { PriceCrossAlertBuilder } from "./PriceCrossAlertBuilder";

type Props = {
  symbol: string;
  alerts: DeskAlert[];
  alertLog: AlertLogEntry[];
  onClearLog: () => void;
  onAddPriceAlert?: (level: number, direction: "above" | "below") => void;
  onToggleAlert?: (id: string) => void;
  onRemoveAlert?: (id: string) => void;
  onSaveAlert?: (alert: DeskAlert) => void;
  symbols?: string[];
  currentPrice?: number;
};

export function AlertsPanel({
  symbol,
  alerts,
  alertLog,
  onClearLog,
  onAddPriceAlert,
  onToggleAlert,
  onRemoveAlert,
  onSaveAlert,
  symbols = [],
  currentPrice,
}: Props) {
  const [editing, setEditing] = useState<DeskAlert | null>(null);
  useEffect(() => {
    setEditing(null);
  }, [symbol]);
  const rows = alertsForSymbol(alerts, symbol);
  const [priceInput, setPriceInput] = useState("");
  const [direction, setDirection] = useState<"above" | "below">("above");
  const [inputError, setInputError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onAddPriceAlert) return;
    const trimmed = priceInput.trim();
    const val = Number(trimmed);
    if (!trimmed || !Number.isFinite(val) || val <= 0) {
      setInputError("Enter a positive numeric price level.");
      return;
    }
    setInputError(null);
    onAddPriceAlert(val, direction);
    setPriceInput("");
  };

  return (
    <div className="alert-panel-stack">
      {onSaveAlert && (
        <PriceCrossAlertBuilder
          key={symbol}
          symbol={symbol}
          symbols={symbols}
          currentPrice={currentPrice}
          editing={editing}
          onDoneEditing={() => setEditing(null)}
          onSave={(alert) => {
            onSaveAlert(alert);
            setEditing(null);
          }}
        />
      )}
      {onAddPriceAlert && (
        <form onSubmit={handleSubmit} className="tree-toolbar" aria-label="Add price alert">
          <select
            className="tree-kind-filter"
            aria-label="Alert cross direction"
            value={direction}
            onChange={(e) => setDirection(e.target.value === "below" ? "below" : "above")}
          >
            <option value="above">Cross above</option>
            <option value="below">Cross below</option>
          </select>
          <input
            type="text"
            inputMode="decimal"
            className="tree-filter"
            placeholder={`${symbol} price…`}
            aria-label="Alert price level"
            value={priceInput}
            onChange={(e) => {
              setPriceInput(e.target.value);
              if (inputError) setInputError(null);
            }}
          />
          <button type="submit" className="hdr-btn">
            Add
          </button>
          {inputError && (
            <p
              role="alert"
              style={{
                margin: "4px 0 0",
                fontSize: 11,
                color: "var(--lena-dn, #ef5350)",
                width: "100%",
              }}
            >
              {inputError}
            </p>
          )}
        </form>
      )}
      <div className="alert-list peer-grid">
        {rows.map((a) => {
          const title = a.symbol !== symbol ? `${a.symbol} · ${a.title}` : a.title;
          const badge = a.enabled === false && a.status !== "inactive" ? "Paused" : statusLabel(a.status);
          return (
            <div key={a.id} style={{ display: "grid", gap: 4 }}>
              <PeerCard
                className="alert-item"
                title={title}
                status={badge}
                line={a.line}
                details={a.details}
              />
              {(onToggleAlert || onRemoveAlert || onSaveAlert) && (
                <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                  {onSaveAlert && a.rule?.type === "price_cross_group" && (
                    <button
                      type="button"
                      className="hdr-btn"
                      aria-label={`Edit ${title}`}
                      onClick={() => setEditing({ ...a })}
                    >
                      Edit
                    </button>
                  )}
                  {onToggleAlert && (
                    <button
                      type="button"
                      className="hdr-btn"
                      aria-label={a.enabled === false || a.status === "inactive" ? `Enable ${title}` : `Disable ${title}`}
                      onClick={() => onToggleAlert(a.id)}
                    >
                      {a.enabled === false || a.status === "inactive" ? "Enable" : "Pause"}
                    </button>
                  )}
                  {onRemoveAlert && (
                    <button
                      type="button"
                      className="hdr-btn"
                      aria-label={`Delete ${title}`}
                      onClick={() => onRemoveAlert(a.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {rows.length === 0 && (
          <p style={{ color: "var(--lena-muted)", fontSize: 12, margin: 0 }}>
            No alerts for {symbol}. Create an alert to watch this symbol.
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