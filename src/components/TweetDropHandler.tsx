import { useEffect, useRef, useState } from "react";
import { revealChartTime } from "../chart/chartRegistry";
import type { UTCTimestamp } from "../chart/canvasChart";
import { newDrawingId, type Drawing } from "../chart/types";
import type { Bar } from "../data/ohlc";
import type { DeskState } from "../hooks/useDeskState";
import { LENA_COMPARE_DRAG_MIME } from "../lib/compareDrag";
import { readDroppedTweet, type DroppedTweet } from "../lib/tweetDrop";
import { loadTweetContent } from "../lib/tweetContent";
import { TweetPreview } from "./TweetPreview";
import { parseTweetPaste } from "../lib/tweetTime";
import { formatTweetTimeUTC, tweetRangeWarning, tweetTime } from "../lib/tweetTimeline";
import { intervalToSeconds } from "../data/intervals";
import "../styles/lena-tweet-drop.css";

type Notice =
  | { kind: "error"; message: string }
  | { kind: "tweet"; tweet: DroppedTweet; anchorTime: number };

export function TweetDropHandler({ desk, bars }: { desk: DeskState; bars: Bar[] }) {
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<DroppedTweet | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const latest = useRef({ desk, bars });
  latest.current = { desk, bars };

  const reveal = (time: number, attempts = 0) => {
    const { desk: d } = latest.current;
    const chart = anchor.current?.parentElement?.querySelector(".chart-canvas-shell");
    if (chart && revealChartTime(chart, time, intervalToSeconds(d.interval))) return;
    if (attempts > 0) {
      setTimeout(() => revealRef.current(time, attempts - 1), 50);
    }
  };

  const place = (tweet: DroppedTweet) => {
    const { desk: d, bars: current } = latest.current;
    if (d.lockDrawings) {
      setNotice({ kind: "error", message: "Unlock drawings to pin this tweet to the timeline." });
      return;
    }
    if (!current.length) {
      setPending(tweet);
      setNotice({ kind: "error", message: "Waiting for chart data to pin this tweet." });
      return;
    }
    // Every tweet is pinned to its posted time, independently of the drop position and symbol.
    const time = tweet.timeSec as UTCTimestamp;
    // Drawing requires numeric coordinates; independent tweet markers ignore these values.
    const a = { time, price: 1 };
    const b = { time, price: 1 };
    const existing = d.drawings.find((drawing) => {
      if (drawing.kind !== "tweet") return false;
      const id = drawing.tweet?.id ?? drawing.url?.match(/\/status(?:es)?\/(\d+)/)?.[1];
      return id === tweet.id;
    });
    if (existing) {
      d.setSelectedDrawing(existing.id);
      // Existing tweet markers stay fixed at their original timeline position.
      if (existing.hidden) {
        d.updateDrawing(existing.id, { hidden: false });
      }
    } else {
      d.addDrawing({
        id: newDrawingId(),
        kind: "tweet",
        a,
        b,
        color: "#1d9bf0",
        text: tweet.text,
        url: tweet.url,
        tweet: {
          id: tweet.id,
          url: tweet.url,
          text: tweet.text,
          postedAt: tweet.timeSec,
        },
      });
    }
    d.setHideDrawings(false);
    d.setShowTweetPaste(false);
    const anchorTime = existing ? tweetTime(existing) : time as number;
    setNotice({ kind: "tweet", tweet, anchorTime });
    requestAnimationFrame(() => reveal(anchorTime, 30));
  };
  const placeRef = useRef(place);
  placeRef.current = place;
  const revealRef = useRef(reveal);
  revealRef.current = reveal;

  useEffect(() => {
    const open = (event: Event) => {
      const root = anchor.current?.parentElement;
      if (!root || !(event.target instanceof Node) || !root.contains(event.target)) return;
      const drawing = (event as CustomEvent<Drawing>).detail;
      if (!drawing || drawing.kind !== "tweet") return;
      const parsed = drawing.url ? parseTweetPaste(drawing.url) : null;
      const tweet = drawing.tweet;
      if (tweet) {
        event.preventDefault();
        setNotice({
          kind: "tweet",
          tweet: { id: tweet.id, url: tweet.url, text: tweet.text, timeSec: tweet.postedAt },
          anchorTime: tweetTime(drawing),
        });
      } else if (parsed?.tweetId && parsed.url && parsed.timeSec != null) {
        event.preventDefault();
        setNotice({
          kind: "tweet",
          tweet: {
            id: parsed.tweetId,
            url: parsed.url,
            text: drawing.text ?? "",
            timeSec: parsed.timeSec,
          },
          anchorTime: tweetTime(drawing),
        });
      }
    };
    window.addEventListener("lena-open-tweet-preview", open);
    return () => window.removeEventListener("lena-open-tweet-preview", open);
  }, []);

  useEffect(() => {
    const placeFromDialog = (event: Event) => {
      const drawing = (event as CustomEvent<Drawing>).detail;
      if (!drawing) return;
      const { desk: d } = latest.current;
      event.preventDefault();
      const existing = drawing.tweet
        ? d.drawings.find((x) => x.kind === "tweet" && x.tweet?.id === drawing.tweet!.id)
        : undefined;
      if (d.lockDrawings) {
        setNotice({ kind: "error", message: "Unlock drawings to pin this tweet to the timeline." });
        return;
      }
      const target = existing ?? drawing;
      if (existing) {
        d.setSelectedDrawing(existing.id);
        if (existing.hidden) d.updateDrawing(existing.id, { hidden: false });
      } else {
        d.addDrawing(drawing);
      }
      d.setHideDrawings(false);
      const time = tweetTime(target);
      if (target.tweet) {
        setNotice({
          kind: "tweet",
          tweet: {
            id: target.tweet.id,
            url: target.tweet.url,
            text: target.tweet.text,
            timeSec: target.tweet.postedAt,
          },
          anchorTime: time,
        });
      }
      requestAnimationFrame(() => revealRef.current(time, 30));
    };
    window.addEventListener("lena-place-tweet", placeFromDialog);
    return () => window.removeEventListener("lena-place-tweet", placeFromDialog);
  }, []);

  const requested = useRef(new Set<string>());
  useEffect(() => {
    for (const drawing of desk.drawings) {
      const tweet = drawing.kind === "tweet" ? drawing.tweet : undefined;
      if (!tweet || tweet.content) continue;
      const key = `${drawing.id}:${tweet.id}`;
      if (requested.current.has(key)) continue;
      requested.current.add(key);
      void loadTweetContent(tweet.id, tweet.url).then(
        (content) => latest.current.desk.enrichTweet(tweet.id, content),
        () => {
          // The preview offers a retry; keep the pin in place.
        },
      );
    }
  }, [desk.drawings]);

  useEffect(() => {
    if (pending && bars.length) {
      setPending(null);
      placeRef.current(pending);
    }
  }, [pending, bars]);

  useEffect(() => {
    let depth = 0;
    const accepts = (e: DragEvent): boolean => {
      const root = anchor.current?.parentElement;
      const target = e.target;
      if (!root || !(target instanceof Node) || !root.contains(target)) return false;
      const types = Array.from(e.dataTransfer?.types ?? []);
      if (types.includes(LENA_COMPARE_DRAG_MIME) || types.includes("Files")) return false;
      if (target instanceof HTMLElement) {
        const editable = target.closest("input, textarea, select, [contenteditable='true']");
        if (editable && !editable.classList.contains("tweet-paste")) return false;
      }
      return types.some((t) => t === "text/uri-list" || t === "text/plain" || t === "text/html");
    };
    const reset = () => {
      depth = 0;
      setDragging(false);
    };
    const enter = (e: DragEvent) => {
      if (!accepts(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (!accepts(e)) return;
      e.preventDefault();
      const dt = e.dataTransfer!;
      dt.dropEffect =
        dt.effectAllowed === "link" ? "link" :
        dt.effectAllowed === "move" ? "move" : "copy";
    };
    const leave = (e: DragEvent) => {
      if (!accepts(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      reset();
      if (!accepts(e) || !e.dataTransfer) return;
      e.preventDefault();
      e.stopPropagation();
      const tweet = readDroppedTweet(e.dataTransfer);
      setPending(null);
      if (!tweet) {
        setNotice({
          kind: "error",
          message: "Drop an X or Twitter post link, such as https://x.com/user/status/123…",
        });
        return;
      }
      placeRef.current(tweet);
    };
    const paste = (e: ClipboardEvent) => {
      if (e.defaultPrevented || !e.clipboardData) return;
      const target = e.target;
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
      if (document.querySelector("[role='dialog']")) return;
      const plain = e.clipboardData.getData("text/plain").trim();
      // Direct chart paste accepts tweet links; bare numeric clipboard text is left alone.
      if (!/(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\//i.test(plain) &&
          !e.clipboardData.getData("text/html")) return;
      const tweet = readDroppedTweet(e.clipboardData);
      if (!tweet) return;
      e.preventDefault();
      placeRef.current(tweet);
    };

    window.addEventListener("paste", paste);
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    window.addEventListener("dragend", reset);
    return () => {
      window.removeEventListener("paste", paste);
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("dragend", reset);
    };
  }, []);

  return (
    <div ref={anchor} className="tweet-drop-handler">
      {dragging && (
        <div className="tweet-drop-overlay" aria-hidden="true">
          Drop a tweet to pin it at the time it was posted
        </div>
      )}
      {notice && (
        <aside
          className="tweet-drop-card"
          aria-label="Dropped tweet"
          role={notice.kind === "error" ? "alert" : "status"}
        >
          <div className="tweet-drop-head">
            <strong>{notice.kind === "error" ? "Could not pin link" : "Tweet"}</strong>
            <button
              type="button"
              className="hdr-btn"
              aria-label="Dismiss dropped tweet"
              onClick={() => {
                setNotice(null);
                setPending(null);
              }}
            >
              ✕
            </button>
          </div>
          {notice.kind === "error" ? (
            <p>{notice.message}</p>
          ) : (
            <>
              <TweetPreview
                id={notice.tweet.id}
                url={notice.tweet.url}
                text={notice.tweet.text}
                content={desk.drawings.find((d) => d.tweet?.id === notice.tweet.id)?.tweet?.content}
                onResolved={(content) => latest.current.desk.enrichTweet(notice.tweet.id, content)}
              />
              <div className="meta">
                Posted {formatTweetTimeUTC(notice.tweet.timeSec)}
                <br />
                Pinned on timeline {formatTweetTimeUTC(notice.anchorTime)}
              </div>
              {tweetRangeWarning(bars, notice.anchorTime, desk.interval) && (
                <p className="tweet-range-warning" role="alert">
                  {tweetRangeWarning(bars, notice.anchorTime, desk.interval)}
                </p>
              )}
              <div className="tweet-drop-actions">
                <button
                  type="button"
                  className="hdr-btn"
                  onClick={() => reveal(notice.anchorTime)}
                >
                  Show on chart
                </button>
                <a href={notice.tweet.url} target="_blank" rel="noopener noreferrer">
                  Open original post
                </a>
              </div>
            </>
          )}
        </aside>
      )}
    </div>
  );
}
