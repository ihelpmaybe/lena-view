import { useEffect, useMemo, useState } from "react";
import type { Bar } from "../data/ohlc";
import type { DeskState } from "../hooks/useDeskState";

type Props = {
  desk: DeskState;
  bars: Bar[];
  onJump: (barIndex: number) => void;
};

function toLocalInputValue(unixSec: number): string {
  const d = new Date(unixSec * 1000);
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
  const close = () => desk.setShowGoToDate(false);
  const first = bars[0]?.time as number | undefined;
  const last = bars[bars.length - 1]?.time as number | undefined;
  const [mode, setMode] = useState<"date" | "bar">("date");
  const [dateVal, setDateVal] = useState(() =>
    last != null ? toLocalInputValue(last) : "",
  );
  const [barVal, setBarVal] = useState(() =>
    bars.length ? String(bars.length) : "1",
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const rangeHint = useMemo(() => {
    if (first == null || last == null) return "No bars loaded";
    return `${new Date(first * 1000).toLocaleString()} → ${new Date(last * 1000).toLocaleString()} · ${bars.length} bars`;
  }, [bars.length, first, last]);

  const jump = () => {
    if (!bars.length) return;
    if (mode === "bar") {
      const n = Math.max(1, Math.min(bars.length, Number(barVal) || 1));
      onJump(n - 1);
    } else {
      const ms = Date.parse(dateVal);
      if (Number.isNaN(ms)) return;
      onJump(findNearestBarIndex(bars, Math.floor(ms / 1000)));
    }
    close();
  };

  return (
    <div className="backdrop" onClick={close}>
      <div
        className="modal go-to-date-modal"
        role="dialog"
        aria-label="Go to date"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>Go to date / bar</span>
          <button type="button" className="hdr-btn" onClick={close}>
            ✕
          </button>
        </div>
        <div className="modal-body" style={{ padding: 12 }}>
          <p style={{ margin: "0 0 10px", fontSize: 12, color: "var(--lena-muted)" }}>
            Jumps the visible series on this PC. {rangeHint}
          </p>
          <div className="ind-tabs" style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={`ind-tab${mode === "date" ? " active" : ""}`}
              onClick={() => setMode("date")}
            >
              Date
            </button>
            <button
              type="button"
              className={`ind-tab${mode === "bar" ? " active" : ""}`}
              onClick={() => setMode("bar")}
            >
              Bar #
            </button>
          </div>
          {mode === "date" ? (
            <label className="field">
              <span>Date & time</span>
              <input
                type="datetime-local"
                value={dateVal}
                onChange={(e) => setDateVal(e.target.value)}
              />
            </label>
          ) : (
            <label className="field">
              <span>Bar index (1–{bars.length || 1})</span>
              <input
                type="number"
                min={1}
                max={bars.length || 1}
                value={barVal}
                onChange={(e) => setBarVal(e.target.value)}
              />
            </label>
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
