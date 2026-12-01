#!/usr/bin/env node
/**
 * Lena bot inbox + runner.
 * GET  /queue
 * POST /findings
 * POST /bot-status
 * POST /run  { bot: smokerLogic|smokerUi|smokerTools|builder }  — spawns the real script
 */
import http from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  markPass,
  readQueue,
  upsertFinding,
  writeQueue,
  ROOT,
} from "./queue-lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.LENA_SMOKE_PORT || 5191);

const RUNNERS = {
  smokerLogic: { script: "smoke-logic.mjs", label: "Smoker Logic" },
  smokerUi: { script: "smoke-ui.mjs", label: "Smoker UI" },
  smokerTools: { script: "smoke-tools.mjs", label: "Smoker Tools" },
  builder: { script: "builder.mjs", label: "Builder" },
};

const running = new Set();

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

  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, running: [...running] }));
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
    const spec = RUNNERS[bot];
    if (!spec) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: `unknown bot ${bot}` }));
      return;
    }
    if (running.has(bot)) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, started: false, reason: "already-running" }));
      return;
    }

    const q = readQueue();
    q.bots[bot] = {
      ...(q.bots[bot] || {}),
      status: "running",
      lastRun: new Date().toISOString(),
    };
    writeQueue(q);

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
      const q2 = readQueue();
      const cur = q2.bots[bot] || {};
      if (cur.status === "running") {
        q2.bots[bot] = {
          ...cur,
          status: code === 0 ? "pass" : "fail",
          lastRun: new Date().toISOString(),
        };
        writeQueue(q2);
      }
      console.log(`[run] ${bot} exit=${code} ${out.slice(0, 200)}`);
    });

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
    const q = readQueue();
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
    q.bots[bot].lastRun = new Date().toISOString();
    writeQueue(q);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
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
    const q = readQueue();
    const bot = data.bot || "smokerUi";
    q.bots[bot] = {
      ...(q.bots[bot] || {}),
      status: data.status || "idle",
      lastRun: new Date().toISOString(),
      found: data.found ?? q.bots[bot]?.found ?? 0,
      ok: data.ok ?? q.bots[bot]?.ok ?? 0,
      built: data.built ?? q.bots[bot]?.built,
      fixed: data.fixed ?? q.bots[bot]?.fixed,
      open: data.open ?? q.bots[bot]?.open,
    };
    writeQueue(q);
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

server.listen(PORT, "127.0.0.1", () => {
  console.log(`lena smoke-server http://127.0.0.1:${PORT} (queue + /run)`);
});
