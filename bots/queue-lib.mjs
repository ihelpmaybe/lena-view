import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "..");
export const QUEUE_PATH = path.join(__dirname, "queue.json");
export const PUBLIC_STATUS = path.join(ROOT, "public", "lena-bots.json");

export function emptyQueue() {
  return {
    updated: new Date().toISOString(),
    round: 0,
    bots: {
      smokerLogic: { status: "idle", lastRun: null, found: 0, ok: 0 },
      smokerUi: { status: "idle", lastRun: null, found: 0, ok: 0 },
      smokerTools: { status: "idle", lastRun: null, found: 0, ok: 0 },
      builder: { status: "idle", lastRun: null, built: 0, open: 0 },
    },
    items: [],
  };
}

export function normalizeBots(bots = {}) {
  const base = emptyQueue().bots;
  return {
    smokerLogic: { ...base.smokerLogic, ...(bots.smokerLogic || {}) },
    smokerUi: { ...base.smokerUi, ...(bots.smokerUi || {}) },
    smokerTools: { ...base.smokerTools, ...(bots.smokerTools || {}) },
    builder: {
      ...base.builder,
      ...(bots.builder || {}),
      // migrate legacy fixer → builder
      ...(bots.fixer && !bots.builder
        ? {
            status: bots.fixer.status,
            lastRun: bots.fixer.lastRun,
            built: bots.fixer.fixed ?? 0,
            open: bots.fixer.open ?? 0,
          }
        : {}),
    },
  };
}

export function readQueue() {
  if (!fs.existsSync(QUEUE_PATH)) return emptyQueue();
  try {
    const q = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
    q.bots = normalizeBots(q.bots);
    q.items = Array.isArray(q.items) ? q.items : [];
    return q;
  } catch {
    return emptyQueue();
  }
}

export function writeQueue(q) {
  q.updated = new Date().toISOString();
  q.bots = normalizeBots(q.bots);
  fs.mkdirSync(path.dirname(QUEUE_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(PUBLIC_STATUS), { recursive: true });
  const text = JSON.stringify(q, null, 2);
  fs.writeFileSync(QUEUE_PATH, text, "utf8");
  fs.writeFileSync(PUBLIC_STATUS, text, "utf8");
}

export function upsertFinding(q, finding) {
  const key = `${finding.bot}:${finding.check}`;
  const existing = q.items.find((i) => i.key === key && i.status !== "done");
  if (existing) {
    existing.detail = finding.detail;
    existing.severity = finding.severity ?? existing.severity;
    existing.updated = new Date().toISOString();
    return existing;
  }
  const item = {
    id: `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    key,
    bot: finding.bot,
    check: finding.check,
    detail: finding.detail,
    severity: finding.severity ?? "med",
    status: "open",
    created: new Date().toISOString(),
    updated: new Date().toISOString(),
  };
  q.items.unshift(item);
  return item;
}

export function markPass(q, bot, check) {
  for (const i of q.items) {
    if (i.bot === bot && i.check === check && i.status === "open") {
      i.status = "done";
      i.updated = new Date().toISOString();
      i.detail = (i.detail || "") + " · re-smoke PASS";
    }
  }
}
