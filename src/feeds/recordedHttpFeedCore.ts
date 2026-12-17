import type { BarFeed, BarFeedRequest } from "./types.ts";
import { barsApiUrl, normalizeHttpBody } from "./httpFeed.ts";
import { filterBarsByRange } from "./range.ts";

export type RecordedHttpResponse = {
  url: string;
  status: number;
  body: unknown;
};

export type RecordedHttpLoader = (
  symbol: string,
  interval: string,
) => RecordedHttpResponse | null;

function recordedUrlMatches(recordingUrl: string, requestUrl: string): boolean {
  if (recordingUrl === requestUrl) return true;
  try {
    const rec = new URL(recordingUrl);
    const req = new URL(requestUrl);
    if (rec.origin !== req.origin || rec.pathname !== req.pathname) return false;
    const recSym = rec.searchParams.get("symbol")?.trim().toUpperCase();
    const reqSym = req.searchParams.get("symbol")?.trim().toUpperCase();
    if (recSym !== reqSym) return false;
    if (rec.searchParams.get("interval")?.trim() !== req.searchParams.get("interval")?.trim()) {
      return false;
    }
    if (!rec.searchParams.has("from") && !rec.searchParams.has("to")) return true;
    return (
      rec.searchParams.get("from") === req.searchParams.get("from") &&
      rec.searchParams.get("to") === req.searchParams.get("to")
    );
  } catch {
    return false;
  }
}

/** Offline-friendly HTTP BarFeed — replays saved JSON responses per symbol|interval. */
export function createRecordedHttpBarFeed(
  baseUrl = "http://fixture.local",
  loadRecording: RecordedHttpLoader,
): BarFeed {
  const feed: BarFeed = async (req: BarFeedRequest) => {
    const rec = loadRecording(req.symbol, req.interval);
    if (!rec) return [];
    const expected = barsApiUrl(baseUrl, req);
    if (!recordedUrlMatches(rec.url, expected)) {
      throw new Error(`recorded url mismatch: ${rec.url} !== ${expected}`);
    }
    if (rec.status < 200 || rec.status >= 300) {
      throw new Error(`recorded status ${rec.status}`);
    }
    if (rec.status === 204 || rec.status === 205) return [];
    const rows = normalizeHttpBody(rec.body);
    return filterBarsByRange(rows, req.from, req.to);
  };
  return feed;
}
