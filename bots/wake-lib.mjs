/**
 * AFK signal: write bots/WAKE when BUILD-NEXT gains queue items (new ids or higher count).
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./queue-lib.mjs";

export const BUILD_NEXT_PATH = path.join(ROOT, "bots", "BUILD-NEXT.json");
export const WAKE_PATH = path.join(ROOT, "bots", "WAKE");

export function snapshotFromItems(items) {
  const list = items || [];
  return {
    ids: new Set(list.map((i) => i.id).filter(Boolean)),
    count: list.length,
  };
}

export function readBuildNextSnapshot() {
  try {
    const raw = fs.readFileSync(BUILD_NEXT_PATH, "utf8");
    const data = JSON.parse(raw);
    return snapshotFromItems(data.items);
  } catch {
    return snapshotFromItems([]);
  }
}

export function buildNextGained(before, after) {
  if (after.count > before.count) return true;
  for (const id of after.ids) {
    if (!before.ids.has(id)) return true;
  }
  return false;
}

export function writeWake(payload) {
  const body = { at: new Date().toISOString(), ...payload };
  fs.writeFileSync(WAKE_PATH, `${JSON.stringify(body)}\n`, "utf8");
  return body;
}

/** @returns {boolean} whether WAKE was written */
export function maybeWakeBuildNext(before, after, source) {
  if (!buildNextGained(before, after)) return false;
  const newIds = [...after.ids].filter((id) => !before.ids.has(id));
  writeWake({
    reason: "build-next-gained",
    source,
    itemCount: after.count,
    newIds,
  });
  return true;
}