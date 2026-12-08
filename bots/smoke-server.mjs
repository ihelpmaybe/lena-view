#!/usr/bin/env node
/**
 * Lena bot inbox + runner.
 * GET  /queue
 * GET  /idle
 * POST /findings
 * POST /kill     { bot, check, killNote, id? } — waive open finding (killNote required)
 * POST /bot-status
 * POST /run  { bot, wait?: true, waitIdle?: true } — spawn; wait=exit; waitIdle=fleet idle first
 * POST /wake/build-next — re-scan BUILD-NEXT; write bots/WAKE if items gained since last snap
 * fs.watch on bots/BUILD-NEXT.json while server is up (same WAKE rules)
 */
import fs from "node:fs";
import http from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  killFinding,
  markPass,
  readQueue,
  readQueueUnlocked,
  upsertFinding,
  writeQueue,
  writeQueueUnlocked,
  withQueueLock,
  ROOT,
} from "./queue-lib.mjs";
import {
  BUILD_NEXT_PATH,
  maybeWakeBuildNext,
  readBuildNextSnapshot,
} from "./wake-lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.LENA_SMOKE_PORT || 5191);

const RUNNERS = {
  smokerLogic: { script: "smoke-logic.mjs", label: "Smoker Logic" },
  smokerUi: { script: "smoke-ui.mjs", label: "Smoker UI" },
  smokerTools: { script: "smoke-tools.mjs", label: "Smoker Tools" },
  builder: { script: "builder.mjs", label: "Builder" },
};

const running = new Set();
/** Per-bot generation — stale close handlers must not rewind lastRun. */
const botRunGen = new Map();

function bumpBotRunning(bot) {
  const gen = (botRunGen.get(bot) || 0) + 1;
  botRunGen.set(bot, gen);
  withQueueLock(() => {
    const q = readQueueUnlocked();
    q.bots[bot] = {
      ...(q.bots[bot] || {}),
      status: "running",
      lastRun: new Date().toISOString(),
      runGen: gen,
    };
    writeQueueUnlocked(q);
  });
  return gen;
}

function finalizeBotRun(bot, gen, code, outTail) {
  withQueueLock(() => {
    const q = readQueueUnlocked();
    const cur = q.bots[bot] || {};
    if (cur.runGen != null && cur.runGen !== gen) {
      console.log(`[run] ${bot} gen=${gen} close ignored (newer run gen=${cur.runGen})`);
      return;
    }
    const scriptStatus = cur.status;
    const fromScript =
      scriptStatus === "pass" || scriptStatus === "fail" ? scriptStatus : null;
    q.bots[bot] = {
      ...cur,
      status: code === 0 ? (fromScript === "fail" ? "fail" : "pass") : "fail",
      lastRun: new Date().toISOString(),
      runExitCode: code,
    };
    writeQueueUnlocked(q);
  });
  console.log(`[run] ${bot} exit=${code} ${outTail}`);
}

const WAIT_IDLE_POLL_MS = 200;
const WAIT_IDLE_MAX_MS = Number(process.env.LENA_WAIT_IDLE_MAX_MS || 600_000);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Block until no bot child is running (parallel `/run` gate). */
async function waitUntilIdle(maxMs = WAIT_IDLE_MAX_MS) {
  const start = Date.now();
  while (running.size > 0) {
    if (Date.now() - start > maxMs) {
      throw new Error(`waitIdle timeout after ${maxMs}ms (still: ${[...running].join(",")})`);
    }
    await sleep(WAIT_IDLE_POLL_MS);
  }
}

function spawnBot(bot, spec) {
  return new Promise((resolve) => {
    const gen = bumpBotRunning(bot);
    running.add(bot);

    const child = spawn(process.execPath, [path.join(__dirname, spec.script)], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let out = "";
    child.stdout?.on("data", (c) => {
      out += c.toString();
    });
    child.stderr?.on("data", (c) => {
      out += c.toString();
    });
    child.on("close", (code) => {
      running.delete(bot);
      const tail = out.slice(0, 400);
      finalizeBotRun(bot, gen, code ?? 1, tail);
      resolve({ code: code ?? 1, output: out });
    });
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);

  if (req.method === "GET" && url.pathname === "/queue") {
    const q = readQueue();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(q));
    return;
  }

  if (req.method === "GET" && (url.pathname === "/idle" || url.pathname === "/health")) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        idle: running.size === 0,
        running: [...running],
      }),
    );
    return;
  }

  if (req.method === "POST" && url.pathname === "/run") {
    const body = await readBody(req);
    let data;
    try {
      data = JSON.parse(body || "{}");
    } catch {
      res.writeHead(400);
      res.end("bad json");
      return;
    }
    const bot = data.bot;
    const wait = !!data.wait;
    const waitIdle = !!(data.waitIdle || data.waitUntilIdle);
    const spec = RUNNERS[bot];
    if (!spec) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: `unknown bot ${bot}` }));
      return;
    }
    if (waitIdle && running.size > 0) {
      try {
        await waitUntilIdle();
      } catch (e) {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: false,
            started: false,
            reason: "wait-idle-timeout",
            detail: e.message,
            running: [...running],
          }),
        );
        return;
      }
    }

    if (running.has(bot)) {
      if (wait) {
        res.writeHead(409, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, started: false, reason: "already-running" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, started: false, reason: "already-running" }));
      return;
    }

    if (wait) {
      const { code, output } = await spawnBot(bot, spec);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          started: true,
          waited: true,
          bot,
          label: spec.label,
          exitCode: code,
          outputTail: output.slice(-800),
        }),
      );
      return;
    }

    spawnBot(bot, spec);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, started: true, bot, label: spec.label }));
    return;
  }

  if (req.method === "POST" && url.pathname === "/findings") {
    const body = await readBody(req);
    let data;
    try {
      data = JSON.parse(body || "{}");
    } catch {
      res.writeHead(400);
      res.end("bad json");
      return;
    }
    withQueueLock(() => {
      const q = readQueueUnlocked();
      const bot = data.bot || "smokerUi";
      if (data.ok) {
        markPass(q, bot, data.check);
      } else {
        upsertFinding(q, {
          bot,
          check: data.check || "unknown",
          detail: data.detail || "",
          severity: data.severity || "med",
        });
      }
      if (!q.bots[bot]) q.bots[bot] = { status: "idle", lastRun: null, found: 0, ok: 0 };
      const cur = q.bots[bot];
      const patch = {
        found: data.found ?? cur.found ?? 0,
        ok: data.ok ?? cur.ok ?? 0,
      };
      if (cur.status === "running") {
        q.bots[bot] = { ...cur, ...patch };
      } else {
        q.bots[bot] = { ...cur, ...patch, lastRun: new Date().toISOString() };
      }
      writeQueueUnlocked(q);
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method === "POST" && url.pathname === "/kill") {
    const body = await readBody(req);
    let data;
    try {
      data = JSON.parse(body || "{}");
    } catch {
      res.writeHead(400);
      res.end("bad json");
      return;
    }
    const killNote = String(data.killNote || "").trim();
    if (!killNote) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "killNote required" }));
      return;
    }
    let killed = null;
    withQueueLock(() => {
      const q = readQueueUnlocked();
      killed = killFinding(q, {
        bot: data.bot,
        check: data.check,
        killNote,
        id: data.id,
      });
      if (killed) writeQueueUnlocked(q);
    });
    if (!killed) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "open finding not found" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, id: killed.id, status: killed.status }));
    return;
  }

  if (req.method === "POST" && url.pathname === "/wake/build-next") {
    const after = readBuildNextSnapshot();
    const woke = maybeWakeBuildNext(buildNextWatchSnap, after, "webhook");
    buildNextWatchSnap = after;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, woke, itemCount: after.count }));
    return;
  }

  if (req.method === "POST" && url.pathname === "/bot-status") {
    const body = await readBody(req);
    let data;
    try {
      data = JSON.parse(body || "{}");
    } catch {
      res.writeHead(400);
      res.end("bad json");
      return;
    }
    withQueueLock(() => {
      const q = readQueueUnlocked();
      const bot = data.bot || "smokerUi";
      const cur = q.bots[bot] || {};
      const incomingStatus = data.status || cur.status || "idle";
      const runGen = data.runGen;
      const staleRunning =
        cur.status === "running" &&
        runGen != null &&
        cur.runGen != null &&
        cur.runGen !== runGen;
      const next = {
        ...cur,
        status: staleRunning ? cur.status : incomingStatus,
        found: data.found ?? cur.found ?? 0,
        ok: data.ok ?? cur.ok ?? 0,
        built: data.built ?? cur.built,
        fixed: data.fixed ?? cur.fixed,
        open: data.open ?? cur.open,
      };
      if (
        !staleRunning &&
        incomingStatus !== "running" &&
        (cur.status !== "running" ||
          incomingStatus === "idle" ||
          incomingStatus === "pass" ||
          incomingStatus === "fail")
      ) {
        next.lastRun = new Date().toISOString();
      }
      q.bots[bot] = next;
      writeQueueUnlocked(q);
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  res.writeHead(404);
  res.end("not found");
});

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

let buildNextWatchSnap = readBuildNextSnapshot();
let buildNextWatchTimer;

function onBuildNextFileChange() {
  clearTimeout(buildNextWatchTimer);
  buildNextWatchTimer = setTimeout(() => {
    const after = readBuildNextSnapshot();
    if (maybeWakeBuildNext(buildNextWatchSnap, after, "file-watch")) {
      console.log(`[wake] BUILD-NEXT gained → bots/WAKE (${after.count} items)`);
    }
    buildNextWatchSnap = after;
  }, 80);
}

try {
  fs.watch(BUILD_NEXT_PATH, { persistent: false }, onBuildNextFileChange);
} catch (e) {
  console.warn(`[wake] fs.watch BUILD-NEXT skipped: ${e.message}`);
}

server.listen(PORT, "127.0.0.1", () => {
  console.log(
    `lena smoke-server http://127.0.0.1:${PORT} (queue + /run wait + /idle + BUILD-NEXT watch)`,
  );
});