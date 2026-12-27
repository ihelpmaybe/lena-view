import { useEffect, useMemo, useRef, useState } from "react";
import type { UTCTimestamp } from "../chart/canvasChart";
import { newDrawingId, type Drawing } from "../chart/types";
import { useModalDialog } from "../hooks/useModalDialog";
import { parseTweetPaste, snapUnixToBars } from "../lib/tweetTime";

type Bar = { time: UTCTimestamp; high: number; low: number };

type Props = {
  bars: Bar[];
  onClose: () => void;
  onPlace: (drawing: Drawing) => void;
};

const MAX_PASTE_CHARS = 4000;
const ALLOWED_TWEET_HOSTS = new Set(["x.com", "www.x.com", "twitter.com", "www.twitter.com"]);

function sanitizeTweetUrl(rawUrl: string | null): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    if (!ALLOWED_TWEET_HOSTS.has(u.hostname.toLowerCase())) return undefined;
    return u.href;
  } catch {
    return undefined;
  }
}

function sanitizeSnippet(rawSnippet: string): string {
  const cleaned = rawSnippet.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 280);
  return cleaned || "Tweet pin";
}

export function TweetPasteModal({ bars, onClose, onPlace }: Props) {
  const { backdropProps, dialogProps } = useModalDialog(onClose);
  const [raw, setRaw] = useState("");
  const pasteTimerRef = useRef<number | null>(null);
  const parsed = useMemo(() => parseTweetPaste(raw), [raw]);
  const safeUrl = useMemo(() => sanitizeTweetUrl(parsed.url), [parsed.url]);
  const canPlace = parsed.ok && bars.length > 0 && parsed.timeSec != null && Number.isFinite(parsed.timeSec);

  useEffect(() => {
    return () => {
      if (pasteTimerRef.current != null) {
        window.clearTimeout(pasteTimerRef.current);
        pasteTimerRef.current = null;
      }
    };
  }, []);

  const place = () => {
    if (!canPlace || parsed.timeSec == null) return;
    const t = snapUnixToBars(
      bars.map((b) => ({ time: b.time as number })),
      parsed.timeSec,
    ) as UTCTimestamp;
    const bar = bars.find((b) => b.time === t) ?? bars[bars.length - 1];
    const hasPrices = bar != null && Number.isFinite(bar.high) && Number.isFinite(bar.low);
    const mid = hasPrices ? (bar.high + bar.low) / 2 : 0;
    const lo = hasPrices ? Math.min(bar.low, mid * 0.98) : 0;
    const hi = hasPrices ? Math.max(bar.high, mid * 1.02) : 1;
    onPlace({
      id: newDrawingId(),
      kind: "tweet",
      a: { time: t, price: hi },
      b: { time: t, price: lo },
      color: "#1d9bf0",
      text: sanitizeSnippet(parsed.snippet),
      url: safeUrl,
    });
    onClose();
  };

  return (
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal"
        style={{ width: 480 }}
        aria-label="Tweet pin"
        {...dialogProps}
      >
        <div className="modal-head">
          <span>Tweet pin</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={onClose}>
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
            maxLength={MAX_PASTE_CHARS}
            aria-label="X or Twitter status URL or tweet ID"
            placeholder="https://x.com/user/status/123…&#10;&#10;optional note text…"
            value={raw}
            onChange={(e) => setRaw(e.target.value.slice(0, MAX_PASTE_CHARS))}
            onPaste={(e) => {
              const t = e.clipboardData.getData("text").slice(0, MAX_PASTE_CHARS);
              if (t) {
                if (pasteTimerRef.current != null) window.clearTimeout(pasteTimerRef.current);
                pasteTimerRef.current = window.setTimeout(() => {
                  pasteTimerRef.current = null;
                  setRaw((cur) => cur || t);
                }, 0);
              }
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && canPlace) {
                e.preventDefault();
                place();
              }
            }}
          />
          <div className={`tweet-parse${canPlace ? " ok" : ""}`} role="status" aria-live="polite">
            {!bars.length ? (
              <div className="meta">No chart bars loaded yet — load a series before pinning.</div>
            ) : parsed.ok ? (
              <>
                <div>
                  <strong>{parsed.iso}</strong>
                </div>
                <div className="meta">{parsed.detail}</div>
                {safeUrl && (
                  <div className="meta" style={{ wordBreak: "break-all" }}>
                    {safeUrl}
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
              disabled={!canPlace}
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
