import type { AlertLogEntry } from "../../lib/alertLog";
import { PeerCard } from "../PeerCard";

type Props = {
  entries: AlertLogEntry[];
  onClear: () => void;
};

/** Local alert trigger history. */
export function AlertLogPanel({ entries, onClear }: Props) {
  return (
    <div className="alert-log">
      <div className="watch-head">
        <span>Alert log</span>
        <button
          type="button"
          className="hdr-btn"
          aria-label="Clear alert log"
          onClick={onClear}
          disabled={!entries.length}
        >
          Clear
        </button>
      </div>
      <p style={{ color: "var(--lena-muted)", fontSize: 11, margin: "0 0 8px" }}>
        Local history on this browser. No cloud push.
      </p>
      <div className="peer-grid">
        {entries.map((e) => {
          const d = new Date(e.at);
          const atLabel = Number.isNaN(d.getTime()) ? String(e.at || "—") : d.toLocaleString();
          return (
            <PeerCard
              key={e.id}
              className="alert-item"
              title={`${e.symbol || "—"} · ${e.title || "Alert"}`}
              status={atLabel}
              line={e.line || "—"}
              details={`Alert id ${e.alertId || "—"}`}
            />
          );
        })}
        {!entries.length && (
          <p style={{ color: "var(--lena-muted)", fontSize: 12, margin: 0 }}>
            No triggers yet. Armed alerts append here when they fire.
          </p>
        )}
      </div>
    </div>
  );
}
