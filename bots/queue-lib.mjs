import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "..");
export const QUEUE_PATH = path.join(__dirname, "queue.json");
export const PUBLIC_STATUS = path.join(ROOT, "public", "lena-bots.json");
export const QUEUE_ARCHIVE_DIR = path.join(__dirname, "queue-archive");
/** Done findings older than this leave `queue.json` (override: LENA_QUEUE_ARCHIVE_DAYS). */
export const DONE_ARCHIVE_DAYS = Number(process.env.LENA_QUEUE_ARCHIVE_DAYS || 3);
const LOCK_PATH = path.join(__dirname, ".queue.lock");

function sleepMs(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    /* spin — short critical sections only */
  }
}

/** Exclusive queue file lock (sync). Prevents parallel /run corrupting queue.json. */
export function withQueueLock(fn) {
  const deadline = Date.now() + 20_000;
  let fd;
  while (Date.now() < deadline) {
    try {
      fd = fs.openSync(LOCK_PATH, "wx");
      break;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      sleepMs(20);
    }
  }
  if (fd === undefined) {
    throw new Error("queue lock timeout after 20s");
  }
  try {
    return fn();
  } finally {
    try {
      fs.closeSync(fd);
    } catch {
      /* ignore */
    }
    try {
      fs.unlinkSync(LOCK_PATH);
    } catch {
      /* stale lock from crashed process — next opener wins */
    }
  }
}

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

export function readQueueUnlocked() {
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

function readArchiveShard(shardPath) {
  if (!fs.existsSync(shardPath)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(shardPath, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/**
 * Move `done` items with `updated` older than `days` into `bots/queue-archive/YYYY-MM-DD.json`.
 * Returns { archived, shardPath }.
 */
export function archiveDoneQueueItems(q, opts = {}) {
  const days = opts.days ?? DONE_ARCHIVE_DAYS;
  const now = opts.now instanceof Date ? opts.now : new Date();
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  const kept = [];
  const toArchive = [];
  for (const item of q.items) {
    if (item.status === "done") {
      const ts = new Date(item.updated || item.created || 0).getTime();
      if (!Number.isNaN(ts) && ts < cutoff) {
        toArchive.push(item);
        continue;
      }
    }
    kept.push(item);
  }
  if (!toArchive.length) {
    return { archived: 0, shardPath: null };
  }
  fs.mkdirSync(QUEUE_ARCHIVE_DIR, { recursive: true });
  const shardName = now.toISOString().slice(0, 10);
  const shardPath = path.join(QUEUE_ARCHIVE_DIR, `${shardName}.json`);
  const existing = readArchiveShard(shardPath);
  const seen = new Set(existing.map((i) => i.id));
  for (const item of toArchive) {
    if (!seen.has(item.id)) {
      existing.push(item);
      seen.add(item.id);
    }
  }
  fs.writeFileSync(shardPath, JSON.stringify(existing, null, 2), "utf8");
  q.items = kept;
  return { archived: toArchive.length, shardPath };
}

export function writeQueueUnlocked(q) {
  archiveDoneQueueItems(q);
  q.updated = new Date().toISOString();
  q.bots = normalizeBots(q.bots);
  fs.mkdirSync(path.dirname(QUEUE_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(PUBLIC_STATUS), { recursive: true });
  const text = JSON.stringify(q, null, 2);
  fs.writeFileSync(QUEUE_PATH, text, "utf8");
  fs.writeFileSync(PUBLIC_STATUS, text, "utf8");
}

export function readQueue() {
  return withQueueLock(readQueueUnlocked);
}

export function writeQueue(q) {
  return withQueueLock(() => writeQueueUnlocked(q));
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

/** Open highs block ship until fixed (done) or waived (killed + killNote). */
export function isHighSeverity(severity = "med") {
  const s = String(severity).toLowerCase();
  return s === "high" || s === "critical" || s === "p0";
}

export function openBlockingHighFindings(q, { bot } = {}) {
  return (q.items || []).filter((i) => {
    if (i.status !== "open" || !isHighSeverity(i.severity)) return false;
    if (bot && i.bot !== bot) return false;
    return true;
  });
}

/**
 * Waive an open finding — requires non-empty operator/agent killNote.
 * Returns the item or null if not found / invalid.
 */
export function killFinding(q, { bot, check, killNote, id }) {
  const note = String(killNote || "").trim();
  if (!note) return null;
  const item = id
    ? q.items.find((i) => i.id === id)
    : q.items.find((i) => i.bot === bot && i.check === check && i.status === "open");
  if (!item) return null;
  item.status = "killed";
  item.killNote = note;
  item.updated = new Date().toISOString();
  item.detail = `${item.detail || ""} · KILL: ${note}`.trim();
  return item;
}

/** @returns { blocking: object[], ok: boolean } */
export function highFindingPolicy(q, { bot, scope = "bot" } = {}) {
  const blocking = openBlockingHighFindings(
    q,
    scope === "global" ? {} : { bot },
  );
  return { blocking, ok: blocking.length === 0 };
}

export function formatBlockingHighs(blocking) {
  return blocking
    .map((i) => `${i.bot}:${i.check} [${i.severity}] ${(i.detail || "").slice(0, 120)}`)
    .join("; ");
}

export function exitIfBlockingHighs(q, { bot, scope = "bot", label = "policy" } = {}) {
  const { blocking, ok } = highFindingPolicy(q, { bot, scope });
  if (ok) return 0;
  console.error(
    `${label}: ${blocking.length} open high finding(s) need a fix or explicit killNote — ${formatBlockingHighs(blocking)}`,
  );
  return 1;
}

/** CLI self-test hook — exits non-zero for verify-smokers.mjs (not a product bug). */
export function exitIfKnownFailFixture(botLabel) {
  if (process.env.LENA_SMOKE_FIXTURE === "fail-known") {
    console.error(
      `${botLabel}: known-fail fixture (LENA_SMOKE_FIXTURE=fail-known — honesty self-test)`,
    );
    process.exit(1);
  }
}