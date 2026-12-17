import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Bar } from "../data/ohlc";
import type { DeskState } from "../hooks/useDeskState";
import { useModalDialog } from "../hooks/useModalDialog";

type Props = {
  desk: DeskState;
  bars: Bar[];
  onJump: (barIndex: number) => void;
};

function toLocalInputValue(unixSec: number): string {
  if (!Number.isFinite(unixSec)) return "";
  const d = new Date(unixSec * 1000);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function findNearestBarIndex(bars: Bar[], unixSec: number): number {
  if (!bars.length) return 0;
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < bars.length; i++) {
    const dist = Math.abs((bars[i]!.time as number) - unixSec);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

/** Go-to-date / go-to-bar jump dialog (local series only). */
export function GoToDateModal({ desk, bars, onJump }: Props) {
  const close = useCallback(() => desk.setShowGoToDate(false), [desk.setShowGoToDate]);
  const { backdropProps, dialogProps } = useModalDialog(close);

  const first = bars[0]?.time as number | undefined;
  const last = bars[bars.length - 1]?.time as number | undefined;
  const [mode, setMode] = useState<"date" | "bar">("date");
  const [dateVal, setDateVal] = useState(() =>
    last != null ? toLocalInputValue(last) : "",
  );
  const [barVal, setBarVal] = useState(() =>
    bars.length ? String(bars.length) : "1",
  );
  const [error, setError] = useState<string | null>(null);
  const seededDateRef = useRef(last != null);

  useEffect(() => {
    if (!seededDateRef.current && last != null) {
      seededDateRef.current = true;
      setDateVal(toLocalInputValue(last));
      setBarVal(String(bars.length));
    }
  }, [bars.length, last]);

  const rangeHint = useMemo(() => {
    if (first == null || last == null || !Number.isFinite(first) || !Number.isFinite(last)) {
      return "No bars loaded";
    }
    return `${new Date(first * 1000).toLocaleString()} → ${new Date(last * 1000).toLocaleString()} · ${bars.length} bars`;
  }, [bars.length, first, last]);

  const jump = () => {
    if (!bars.length) return;
    setError(null);
    if (mode === "bar") {
      const trimmed = barVal.trim();
      const raw = Number(trimmed);
      if (!trimmed || !Number.isFinite(raw) || raw < 1 || raw > bars.length) {
        setError(`Enter a bar number between 1 and ${bars.length}.`);
        return;
      }
      onJump(Math.round(raw) - 1);
    } else {
      const ms = Date.parse(dateVal.trim());
      if (!dateVal.trim() || Number.isNaN(ms)) {
        setError("Enter a valid date and time.");
        return;
      }
      onJump(findNearestBarIndex(bars, Math.floor(ms / 1000)));
    }
    close();
  };

  return (
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal go-to-date-modal"
        aria-label="Go to date"
        {...dialogProps}
      >
        <div className="modal-head">
          <span>Go to date / bar</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={close}>
            ✕
          </button>
        </div>
        <div className="modal-body" style={{ padding: 12 }}>
          <p style={{ margin: "0 0 10px", fontSize: 12, color: "var(--lena-muted)" }}>
            Jumps the visible series on this PC. {rangeHint}
          </p>
          <div className="ind-tabs" role="tablist" aria-label="Jump mode" style={{ marginBottom: 10 }}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "date"}
              className={`ind-tab${mode === "date" ? " active" : ""}`}
              onClick={() => {
                setMode("date");
                setError(null);
              }}
            >
              Date
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "bar"}
              className={`ind-tab${mode === "bar" ? " active" : ""}`}
              onClick={() => {
                setMode("bar");
                setError(null);
              }}
            >
              Bar #
            </button>
          </div>
          {mode === "date" ? (
            <label className="field">
              <span>Date & time</span>
              <input
                autoFocus
                type="datetime-local"
                value={dateVal}
                onChange={(e) => {
                  setDateVal(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    jump();
                  }
                }}
              />
            </label>
          ) : (
            <label className="field">
              <span>Bar index (1–{bars.length || 1})</span>
              <input
                autoFocus
                type="number"
                min={1}
                max={bars.length || 1}
                step={1}
                value={barVal}
                onChange={(e) => {
                  setBarVal(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    jump();
                  }
                }}
              />
            </label>
          )}
          {error && (
            <p role="alert" style={{ margin: "8px 0 0", fontSize: 12, color: "var(--lena-dn, #ef5350)" }}>
              {error}
            </p>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "flex-end" }}>
            <button type="button" className="hdr-btn" onClick={close}>
              Cancel
            </button>
            <button type="button" className="hdr-btn primary" onClick={jump} disabled={!bars.length}>
              Jump
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
