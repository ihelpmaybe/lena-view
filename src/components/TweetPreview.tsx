import { useEffect, useState } from "react";
import type { TweetContent, TweetReference } from "../chart/types";
import { loadTweetContent, tweetHandleFromUrl } from "../lib/tweetContent";
import "../styles/lena-tweet-drop.css";

type Props = {
  id: string;
  url: string;
  text?: string;
  content?: TweetContent;
  note?: string;
  delay?: number;
  onResolved?: (content: TweetContent) => void;
};

function author(name: string, handle: string): string {
  if (name && handle && name !== handle) return `${name} (@${handle})`;
  return handle ? `@${handle}` : name;
}

function Reference({ label, value }: { label: string; value: TweetReference }) {
  return (
    <blockquote className="tweet-preview-reference">
      <div className="meta">
        {label} <strong>{author(value.authorName, value.authorHandle)}</strong>
      </div>
      {value.text && <div className="tweet-preview-text">{value.text}</div>}
      {value.url && (
        <a href={value.url} target="_blank" rel="noopener noreferrer">
          View referenced post
        </a>
      )}
    </blockquote>
  );
}

function TweetImage({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <div className="meta">
      Could not load image.{" "}
      <a href={url} target="_blank" rel="noopener noreferrer">Open image</a>
    </div>
  ) : (
    <a href={url} target="_blank" rel="noopener noreferrer">
      <img
        src={url}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    </a>
  );
}

export function TweetPreview({ id, url, text = "", content, note, delay = 0, onResolved }: Props) {
  const [state, setState] = useState<{
    id: string;
    content?: TweetContent;
    failed?: boolean;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);

  const missingImages = Boolean(content?.media?.length && !content.images?.length);
  useEffect(() => {
    if (content && !missingImages) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      loadTweetContent(id, url).then(
        (loaded) => {
          if (!cancelled) {
            setState({ id, content: loaded });
            onResolved?.(loaded);
          }
        },
        () => {
          if (!cancelled) setState({ id, failed: true });
        },
      );
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // The callback only stores resolved content; changes to it should not restart the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, url, content, delay, attempt, missingImages]);

  const current = state?.id === id ? state : null;
  const resolved = missingImages && current?.content ? current.content : content ?? current?.content;
  const h = tweetHandleFromUrl(url);
  const fallbackText = text && text !== "Tweet pin" && text !== id ? text : "";

  return (
    <div className="tweet-preview">
      <div className="tweet-preview-author">
        {resolved
          ? author(resolved.authorName, resolved.authorHandle)
          : h ? `@${h}` : "X post"}
      </div>
      {resolved ? (
        <>
          {resolved.replyTo && (
            <div className="meta">Replying to @{resolved.replyTo}</div>
          )}
          {resolved.reply && <Reference label="In reply to" value={resolved.reply} />}
          {resolved.text && <p className="tweet-preview-text">{resolved.text}</p>}
          {resolved.quote && <Reference label="Quoting" value={resolved.quote} />}
          {resolved.images?.length ? (
            <div className="tweet-preview-images">
              {resolved.images.map((image, i) => (
                <TweetImage key={`${id}:${image.url}`} url={image.url} alt={image.alt || `Image ${i + 1} attached to the post`} />
              ))}
            </div>
          ) : resolved.media?.length ? (
            <div className="meta">Attached media: {resolved.media.join("; ")}</div>
          ) : null}
        </>
      ) : (
        <>
          {fallbackText && <p className="tweet-preview-text">{fallbackText}</p>}
          {current?.failed ? (
            <div className="meta">
              Could not load this post. It may be private, deleted, or unavailable offline.{" "}
              <button
                type="button"
                className="hdr-btn"
                onClick={() => {
                  setState(null);
                  setAttempt((n) => n + 1);
                }}
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="meta">Loading post…</div>
          )}
        </>
      )}
      {note && <div className="meta tweet-preview-text">Note: {note}</div>}
    </div>
  );
}
