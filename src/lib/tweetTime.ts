/**
 * Resolve a chart time from a pasted X/Twitter URL or free text.
 * Uses the public snowflake layout — no X API / no billed calls.
 *
 * Snowflake: (id >> 22) + 1288834974657 → ms since Unix epoch
 */

const TW_EPOCH_MS = 1288834974657n;

const STATUS_RE =
  /(?:https?:\/\/)?(?:www\.)?(?:twitter\.com|x\.com)\/[^/\s]+\/status(?:es)?\/(\d{5,25})/i;
const BARE_ID_RE = /^\s*(\d{15,25})\s*$/;
const ISO_RE =
  /\b(20\d{2}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?)\b/;

export type TweetPinParse = {
  ok: boolean;
  timeSec: number | null;
  iso: string | null;
  tweetId: string | null;
  url: string | null;
  snippet: string;
  detail: string;
};

function safeIsoFromUnixSec(timeSec: number): string | null {
  if (!Number.isFinite(timeSec)) return null;
  const d = new Date(timeSec * 1000);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function snowflakeToUnixSec(id: string | bigint): number {
  try {
    const n = typeof id === "bigint" ? id : BigInt(id.trim());
    if (n < 0n) return NaN;
    const ms = Number((n >> 22n) + TW_EPOCH_MS);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : NaN;
  } catch {
    return NaN;
  }
}

export function parseTweetPaste(raw: string): TweetPinParse {
  const text = raw.trim();
  if (!text) {
    return {
      ok: false,
      timeSec: null,
      iso: null,
      tweetId: null,
      url: null,
      snippet: "",
      detail: "Paste an X/Twitter status URL (or tweet id).",
    };
  }

  const status = text.match(STATUS_RE);
  if (status) {
    const tweetId = status[1]!;
    const timeSec = snowflakeToUnixSec(tweetId);
    const isoStr = safeIsoFromUnixSec(timeSec);
    if (isoStr) {
      return {
        ok: true,
        timeSec,
        iso: isoStr,
        tweetId,
        url: status[0].startsWith("http") ? status[0] : `https://x.com/i/status/${tweetId}`,
        snippet: clipSnippet(text),
        detail: "Time from tweet snowflake id",
      };
    }
  }

  const bare = text.match(BARE_ID_RE);
  if (bare) {
    const tweetId = bare[1]!;
    const timeSec = snowflakeToUnixSec(tweetId);
    const isoStr = safeIsoFromUnixSec(timeSec);
    if (isoStr) {
      return {
        ok: true,
        timeSec,
        iso: isoStr,
        tweetId,
        url: `https://x.com/i/status/${tweetId}`,
        snippet: clipSnippet(text),
        detail: "Time from tweet id",
      };
    }
  }

  const iso = text.match(ISO_RE);
  if (iso) {
    const rawIso = iso[1]!;
    const normalized = rawIso.includes("T") ? rawIso : rawIso.replace(" ", "T");
    const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
    const ms = Date.parse(hasZone ? normalized : `${normalized}Z`);
    if (Number.isFinite(ms)) {
      const timeSec = Math.floor(ms / 1000);
      const isoStr = safeIsoFromUnixSec(timeSec);
      if (isoStr) {
        return {
          ok: true,
          timeSec,
          iso: new Date(ms).toISOString(),
          tweetId: null,
          url: null,
          snippet: clipSnippet(text),
          detail: "Time from date in paste",
        };
      }
    }
  }

  return {
    ok: false,
    timeSec: null,
    iso: null,
    tweetId: null,
    url: null,
    snippet: clipSnippet(text),
    detail: "No status URL / tweet id / ISO date found",
  };
}

function clipSnippet(text: string) {
  const cleaned = text
    .replace(STATUS_RE, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Tweet pin";
  return cleaned.length > 80 ? `${cleaned.slice(0, 77)}…` : cleaned;
}

/** Nearest bar time (or exact if bars empty). */
export function snapUnixToBars(
  bars: { time: number }[],
  timeSec: number,
): number {
  if (!bars.length || !Number.isFinite(timeSec)) return timeSec;
  let best = bars[0]!.time;
  let bestDt = Math.abs(best - timeSec);
  for (const b of bars) {
    if (!Number.isFinite(b.time)) continue;
    const dt = Math.abs(b.time - timeSec);
    if (dt < bestDt) {
      best = b.time;
      bestDt = dt;
    }
  }
  return best;
}
