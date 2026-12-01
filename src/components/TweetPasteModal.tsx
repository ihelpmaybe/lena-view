import { useEffect, useMemo, useState } from "react";
import type { UTCTimestamp } from "lightweight-charts";
import { newDrawingId, type Drawing } from "../chart/types";
import { parseTweetPaste, snapUnixToBars } from "../lib/tweetTime";

type Bar = { time: UTCTimestamp; high: number; low: number };

type Props = {
  bars: Bar[];
  onClose: () => void;
  onPlace: (drawing: Drawing) => void;
};

export function TweetPasteModal({ bars, onClose, onPlace }: Props) {
  const [raw, setRaw] = useState("");
  const parsed = useMemo(() => parseTweetPaste(raw), [raw]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const place = () => {
    if (!parsed.ok || parsed.timeSec == null) return;
    const t = snapUnixToBars(
      bars.map((b) => ({ time: b.time as number })),
      parsed.timeSec,
    ) as UTCTimestamp;
    const bar = bars.find((b) => b.time === t) ?? bars[bars.length - 1];
    const mid = bar ? (bar.high + bar.low) / 2 : 0;
    const lo = bar ? Math.min(bar.low, mid * 0.98) : 0;
    const hi = bar ? Math.max(bar.high, mid * 1.02) : 1;
    onPlace({
      id: newDrawingId(),
      kind: "tweet",
      a: { time: t, price: hi },
      b: { time: t, price: lo },
      color: "#1d9bf0",
      text: parsed.snippet || "Tweet pin",
      url: parsed.url ?? undefined,
    });
    onClose();
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal"
        style={{ width: 480 }}
        role="dialog"
        aria-label="Tweet pin"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>Tweet pin</span>
          <button type="button" className="hdr-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body about-body">
          <p style={{ marginTop: 0 }}>
            Paste an <strong>X/Twitter status URL</strong> (or tweet id). We read the
            time from the snowflake — no X login, no API credits — and drop a
            vertical pin on that bar.
          </p>
          <textarea
            className="tweet-paste"
            autoFocus
            rows={5}
            placeholder="https://x.com/user/status/123…&#10;&#10;optional note text…"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            onPaste={(e) => {
              const t = e.clipboardData.getData("text");
              if (t) {
                // let default paste land, then parse on next paint via state
                window.setTimeout(() => setRaw((cur) => cur || t), 0);
              }
            }}
          />
          <div className={`tweet-parse${parsed.ok ? " ok" : ""}`}>
            {parsed.ok ? (
              <>
                <div>
                  <strong>{parsed.iso}</strong>
                </div>
                <div className="meta">{parsed.detail}</div>
                {parsed.url && (
                  <div className="meta" style={{ wordBreak: "break-all" }}>
                    {parsed.url}
                  </div>
                )}
              </>
            ) : (
              <div className="meta">{parsed.detail}</div>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button
              type="button"
              className="hdr-btn primary"
              disabled={!parsed.ok}
              onClick={place}
            >
              Pin on chart
            </button>
            <button type="button" className="hdr-btn" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
