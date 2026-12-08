import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { BarFeedRequest } from "./types.ts";
import type { HttpFetchLike } from "./httpFeed.ts";
import { barsApiUrl } from "./httpFeed.ts";
import {
  createRecordedHttpBarFeed as createRecordedHttpBarFeedWithLoader,
  type RecordedHttpResponse,
} from "./recordedHttpFeedCore.ts";

export type { RecordedHttpResponse } from "./recordedHttpFeedCore.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const RECORDED_HTTP_DIR = path.join(ROOT, "fixtures", "http");

function recordingPath(symbol: string, interval: string): string {
  const slug = `${symbol.trim().toUpperCase()}-${interval}`;
  return path.join(RECORDED_HTTP_DIR, `${slug}.json`);
}

export function loadRecordedResponse(symbol: string, interval: string): RecordedHttpResponse | null {
  const p = recordingPath(symbol, interval);
  if (!fs.existsSync(p)) return null;
  const raw = JSON.parse(fs.readFileSync(p, "utf8")) as RecordedHttpResponse;
  return raw;
}

export function createRecordedHttpBarFeedFromFixtures(baseUrl = "http://fixture.local") {
  return createRecordedHttpBarFeedWithLoader(baseUrl, loadRecordedResponse);
}

/** Node smoke alias */
export const createRecordedHttpBarFeed = createRecordedHttpBarFeedFromFixtures;

/** Test helper — fetch once and write fixtures/http/*.json for smoke replay. */
export async function recordHttpBarsToFixture(
  baseUrl: string,
  req: BarFeedRequest,
  fetchFn: HttpFetchLike = fetch,
): Promise<string> {
  const url = barsApiUrl(baseUrl, req);
  const res = await fetchFn(url);
  const body = await res.json();
  const doc: RecordedHttpResponse = { url, status: res.status, body };
  const out = recordingPath(req.symbol, req.interval);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(doc, null, 2));
  return out;
}