// Node-only filesystem feed. Excluded from the browser library build and
// type-checked separately with `npx tsc -p tsconfig.recorded.json`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { BarFeedRequest } from "./types.ts";
import type { HttpFetchLike } from "./httpFeed.ts";
import { barsApiUrl, parseHttpJson } from "./httpFeed.ts";
import {
  createRecordedHttpBarFeed as createRecordedHttpBarFeedWithLoader,
  type RecordedHttpResponse,
} from "./recordedHttpFeedCore.ts";

export type { RecordedHttpResponse } from "./recordedHttpFeedCore.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const RECORDED_HTTP_DIR = path.join(ROOT, "fixtures", "http");

const SAFE_SEGMENT = /^[A-Za-z0-9._-]+$/;

function recordingPath(symbol: string, interval: string): string {
  const sym = symbol.trim().toUpperCase();
  const intv = interval.trim();
  if (
    !SAFE_SEGMENT.test(sym) ||
    !SAFE_SEGMENT.test(intv) ||
    sym.includes("..") ||
    intv.includes("..")
  ) {
    throw new Error(`Invalid recorded fixture key: ${symbol}|${interval}`);
  }
  const slug = `${sym}-${intv}`;
  const resolved = path.resolve(RECORDED_HTTP_DIR, `${slug}.json`);
  const prefix = RECORDED_HTTP_DIR.endsWith(path.sep)
    ? RECORDED_HTTP_DIR
    : `${RECORDED_HTTP_DIR}${path.sep}`;
  if (!resolved.startsWith(prefix)) {
    throw new Error(`Recorded fixture path escapes fixtures directory: ${slug}`);
  }
  return resolved;
}

export function loadRecordedResponse(symbol: string, interval: string): RecordedHttpResponse | null {
  const p = recordingPath(symbol, interval);
  if (!fs.existsSync(p)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(p, "utf8"));
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid recorded fixture JSON at ${path.basename(p)}: ${detail}`);
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    typeof (parsed as { url?: unknown }).url !== "string" ||
    typeof (parsed as { status?: unknown }).status !== "number"
  ) {
    throw new Error(`Malformed recorded fixture document at ${path.basename(p)}`);
  }
  return parsed as RecordedHttpResponse;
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
  const body = await parseHttpJson(res, req);
  const doc: RecordedHttpResponse = { url, status: res.status, body };
  const out = recordingPath(req.symbol, req.interval);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(doc, null, 2));
  return out;
}
