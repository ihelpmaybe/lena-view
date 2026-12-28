import type { Drawing } from "../chart/types";
import type { DeskState } from "../hooks/useDeskState";
import { drawingLabel } from "../lib/drawings";
import { TweetPreview } from "./TweetPreview";
import { formatTweetTimeUTC } from "../lib/tweetTimeline";

type LineStyle = "solid" | "dashed" | "dotted";

type Props = {
  desk: DeskState;
  drawing: Drawing;
};

const WIDTHS = [1, 1.25, 2, 3, 4] as const;
const WIDTH_MIN = 0.5;
const WIDTH_MAX = 16;
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const VALID_STYLES = new Set<LineStyle>(["solid", "dashed", "dotted"]);
const STYLES: { id: LineStyle; label: string }[] = [
  { id: "solid", label: "Solid" },
  { id: "dashed", label: "Dashed" },
  { id: "dotted", label: "Dotted" },
];

function safeStrokeWidth(raw: number | undefined): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 1.25;
  return Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, raw));
}

function safeLineStyle(raw: string | undefined): LineStyle {
  return raw && VALID_STYLES.has(raw as LineStyle) ? (raw as LineStyle) : "solid";
}

/** Stroke width / style / extend for the selected drawing. */
export function DrawingPropertiesPanel({ desk, drawing }: Props) {
  const isLocked = desk.lockDrawings || Boolean(drawing.locked);
  const strokeWidth = safeStrokeWidth(drawing.strokeWidth);
  const lineStyle = safeLineStyle(drawing.lineStyle);
  const safeColor = HEX_COLOR_RE.test(drawing.color) ? drawing.color : "#2962ff";
  const widthOptions = (WIDTHS as readonly number[]).includes(strokeWidth)
    ? [...WIDTHS]
    : [...WIDTHS, strokeWidth].sort((a, b) => a - b);

  return (
    <div className="draw-props" aria-label="Drawing properties">
      <div className="draw-props-head">
        <strong>{drawingLabel(drawing.kind, drawing.text)}</strong>
        <span className="draw-props-muted">{isLocked ? "Locked" : "Properties"}</span>
      </div>
      {drawing.tweet && (
        <div className="draw-props-tweet" aria-label="Tweet details">
          <TweetPreview
            id={drawing.tweet.id}
            url={drawing.tweet.url}
            text={drawing.tweet.text}
            content={drawing.tweet.content}
            note={drawing.tweet.note}
            onResolved={(content) => desk.enrichTweet?.(drawing.tweet!.id, content)}
          />
          <div className="draw-props-muted">
            Posted {formatTweetTimeUTC(drawing.tweet.postedAt)}
            <br />
            Pinned on timeline {formatTweetTimeUTC(drawing.tweet?.postedAt ?? drawing.a.time as number)}
          </div>
          <a href={drawing.tweet.url} target="_blank" rel="noopener noreferrer">
            Open original post
          </a>
        </div>
      )}
      <label className="draw-props-field">
        <span>Color</span>
        <input
          type="color"
          aria-label="Drawing color"
          disabled={isLocked}
          value={safeColor}
          onChange={(e) => {
            const val = e.target.value;
            if (!isLocked && HEX_COLOR_RE.test(val)) {
              desk.updateDrawing(drawing.id, { color: val });
            }
          }}
        />
      </label>
      <label className="draw-props-field">
        <span>Stroke</span>
        <select
          aria-label="Drawing stroke width"
          disabled={isLocked}
          value={String(strokeWidth)}
          onChange={(e) => {
            const w = Number(e.target.value);
            if (!isLocked && Number.isFinite(w) && w >= WIDTH_MIN && w <= WIDTH_MAX) {
              desk.updateDrawing(drawing.id, { strokeWidth: w });
            }
          }}
        >
          {widthOptions.map((w) => (
            <option key={w} value={w}>
              {w}px
            </option>
          ))}
        </select>
      </label>
      <label className="draw-props-field">
        <span>Style</span>
        <select
          aria-label="Drawing line style"
          disabled={isLocked}
          value={lineStyle}
          onChange={(e) => {
            const val = e.target.value;
            if (!isLocked && VALID_STYLES.has(val as LineStyle)) {
              desk.updateDrawing(drawing.id, { lineStyle: val as LineStyle });
            }
          }}
        >
          {STYLES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="draw-props-check">
        <input
          type="checkbox"
          disabled={isLocked}
          checked={Boolean(drawing.extendLeft)}
          onChange={(e) => {
            if (!isLocked) desk.updateDrawing(drawing.id, { extendLeft: e.target.checked });
          }}
        />
        Extend left
      </label>
      <label className="draw-props-check">
        <input
          type="checkbox"
          disabled={isLocked}
          checked={Boolean(drawing.extendRight)}
          onChange={(e) => {
            if (!isLocked) desk.updateDrawing(drawing.id, { extendRight: e.target.checked });
          }}
        />
        Extend right
      </label>
    </div>
  );
}
