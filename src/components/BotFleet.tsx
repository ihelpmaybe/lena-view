import { useCallback, useEffect, useState } from "react";
import { runInPageSmoke } from "../bots/inPageSmoke";

type BotState = {
  status: string;
  lastRun: string | null;
  found?: number;
  ok?: number;
  built?: number;
  fixed?: number;
  open?: number;
};

type Queue = {
  updated?: string;
  bots: {
    smokerLogic: BotState;
    smokerUi: BotState;
    smokerTools: BotState;
    builder: BotState;
  };
  items: {
    id: string;
    bot: string;
    check: string;
    detail: string;
    severity: string;
    status: string;
  }[];
};

const empty: Queue = {
  bots: {
    smokerLogic: { status: "idle", lastRun: null },
    smokerUi: { status: "idle", lastRun: null },
    smokerTools: { status: "idle", lastRun: null },
    builder: { status: "idle", lastRun: null },
  },
  items: [],
};

const ENDPOINT = "http://127.0.0.1:5191";

async function postRun(bot: string) {
  const res = await fetch(`${ENDPOINT}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bot }),
  });
  if (!res.ok) throw new Error(`run ${bot} HTTP ${res.status}`);
  return res.json() as Promise<{ ok: boolean; started?: boolean; reason?: string; error?: string }>;
}

export function BotFleet() {
  const [q, setQ] = useState<Queue>(empty);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [serverUp, setServerUp] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${ENDPOINT}/queue`);
      if (res.ok) {
        const data = await res.json();
        setServerUp(true);
        setQ({
          ...empty,
          ...data,
          bots: { ...empty.bots, ...(data.bots || {}) },
        });
        return;
      }
      setServerUp(false);
    } catch {
      setServerUp(false);
    }
    try {
      const res = await fetch("/lena-bots.json?" + Date.now());
      if (res.ok) {
        const data = await res.json();
        setQ({
          ...empty,
          ...data,
          bots: { ...empty.bots, ...(data.bots || {}) },
        });
      }
    } catch {
      /* */
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = window.setInterval(refresh, 2000);
    return () => clearInterval(id);
  }, [refresh]);

  const waitDone = async (botKey: keyof Queue["bots"], ms = 45000) => {
    const start = Date.now();
    while (Date.now() - start < ms) {
      await new Promise((r) => setTimeout(r, 600));
      await refresh();
      const st = (await (async () => {
        try {
          const res = await fetch(`${ENDPOINT}/queue`);
          if (!res.ok) return null;
          const data = await res.json();
          return data.bots?.[botKey]?.status as string | undefined;
        } catch {
          return null;
        }
      })());
      if (st && st !== "running") return st;
    }
    return "timeout";
  };

  const runCliBot = async (bot: keyof Queue["bots"], label: string) => {
    setBusy(bot);
    setLog((l) => [`${label}: starting…`, ...l].slice(0, 40));
    try {
      const r = await postRun(bot);
      if (!r.started && r.reason === "already-running") {
        setLog((l) => [`${label}: already running`, ...l]);
      } else {
        const st = await waitDone(bot);
        setLog((l) => [`${label}: ${st}`, ...l]);
      }
    } catch (e) {
      setLog((l) => [
        `${label}: smoke-server down? ${String(e)} — start: npm run smoke:server`,
        ...l,
      ]);
      setServerUp(false);
    }
    await refresh();
    setBusy(null);
  };

  const runUi = async () => {
    setBusy("smokerUi");
    setLog((l) => ["Smoker UI: in-page crawl…", ...l]);
    try {
      await fetch(`${ENDPOINT}/bot-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bot: "smokerUi", status: "running" }),
      });
    } catch {
      /* */
    }
    try {
      const result = await runInPageSmoke();
      setLog((l) => [
        `Smoker UI done — ${result.ok} pass / ${result.fail} fail`,
        ...result.lines,
        ...l,
      ].slice(0, 60));
    } catch (e) {
      setLog((l) => [`Smoker UI error: ${String(e)}`, ...l]);
    }
    await refresh();
    setBusy(null);
  };

  const open = q.items.filter((i) => i.status === "open");

  return (
    <aside className="bot-fleet" aria-label="Lena bot fleet">
      <div className="bot-fleet-head">
        <strong>Bot fleet · 3 smokers + builder</strong>
        <button type="button" className="hdr-btn" onClick={refresh}>
          Refresh
        </button>
      </div>

      {!serverUp && (
        <div className="bot-warn">
          Smoke server offline (:5191). CLI runs need{" "}
          <code>npm run smoke:server</code>. UI smoker still works in-page.
        </div>
      )}

      <div className="bot-grid">
        <BotCard
          title="Smoker Logic"
          subtitle="Math + modules"
          bot={q.bots.smokerLogic}
          busy={busy === "smokerLogic"}
          actionLabel={busy === "smokerLogic" ? "Running…" : "Run now"}
          onAction={() => runCliBot("smokerLogic", "Smoker Logic")}
        />
        <BotCard
          title="Smoker UI"
          subtitle="Live desk crawl"
          bot={q.bots.smokerUi}
          busy={busy === "smokerUi"}
          actionLabel={busy === "smokerUi" ? "Crawling…" : "Crawl now"}
          onAction={runUi}
        />
        <BotCard
          title="Smoker Tools"
          subtitle="Tweet pin · catalog · pkg"
          bot={q.bots.smokerTools}
          busy={busy === "smokerTools"}
          actionLabel={busy === "smokerTools" ? "Running…" : "Run now"}
          onAction={() => runCliBot("smokerTools", "Smoker Tools")}
        />
        <BotCard
          title="Builder"
          subtitle="Burns BUILD-NEXT"
          bot={q.bots.builder}
          busy={busy === "builder"}
          actionLabel={busy === "builder" ? "Building…" : "Build now"}
          onAction={() => runCliBot("builder", "Builder")}
        />
      </div>

      <div className="bot-queue">
        <div className="bot-queue-head">Open findings ({open.length})</div>
        {open.length === 0 && <div className="bot-empty">Queue clean</div>}
        <div className="bot-findings">
          {open.slice(0, 12).map((i) => (
            <div key={i.id} className={`bot-finding sev-${i.severity}`}>
              <span className="bot-tag">{i.bot}</span>
              <span className="bot-check">{i.check}</span>
              <span className="bot-detail">{i.detail}</span>
            </div>
          ))}
        </div>
      </div>

      {log.length > 0 && (
        <pre className="bot-log">{log.slice(0, 20).join("\n")}</pre>
      )}
    </aside>
  );
}

function BotCard({
  title,
  subtitle,
  bot,
  busy,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle: string;
  bot: BotState;
  busy: boolean;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className={`bot-card status-${bot.status || "idle"}`}>
      <div className="bot-card-top">
        <div>
          <div className="bot-card-title">{title}</div>
          <div className="bot-card-sub">{subtitle}</div>
        </div>
        <span className="bot-pill">{bot.status || "idle"}</span>
      </div>
      <div className="bot-card-stats">
        {bot.ok != null && <span>ok {bot.ok}</span>}
        {bot.found != null && <span>found {bot.found}</span>}
        {bot.built != null && <span>built {bot.built}</span>}
        {bot.fixed != null && <span>fixed {bot.fixed}</span>}
        {bot.open != null && <span>open {bot.open}</span>}
      </div>
      <div className="bot-card-meta">
        {bot.lastRun ? new Date(bot.lastRun).toLocaleTimeString() : "never"}
      </div>
      <button type="button" className="hdr-btn primary" disabled={busy} onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  );
}
