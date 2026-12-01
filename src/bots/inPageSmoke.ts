/** In-page Smoker UI — crawls the live desk DOM and posts to smoke-server :5191 */

const ENDPOINT = "http://127.0.0.1:5191";

async function post(path: string, body: unknown) {
  try {
    await fetch(`${ENDPOINT}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return true;
  } catch {
    return false;
  }
}

async function finding(ok: boolean, check: string, detail: string, severity = "high") {
  await post("/findings", { bot: "smokerUi", ok, check, detail, severity });
  return ok;
}

export type InPageSmokeResult = {
  ok: number;
  fail: number;
  lines: string[];
};

export async function runInPageSmoke(): Promise<InPageSmokeResult> {
  await post("/bot-status", { bot: "smokerUi", status: "running" });
  const lines: string[] = [];
  let ok = 0;
  let fail = 0;

  const check = async (pass: boolean, name: string, detail: string, sev = "high") => {
    lines.push(`${pass ? "PASS" : "FAIL"} ${name} — ${detail}`);
    if (pass) ok++;
    else fail++;
    await finding(pass, name, detail, sev);
  };

  await check(!!document.querySelector(".lena-chart, .chart-wrap"), "chart-mount", "chart shell");
  await check(!!document.querySelector(".scale-dock"), "scale-dock", "scale cog corner");
  const gear = document.querySelector(".scale-gear") as HTMLButtonElement | null;
  await check(!!gear, "scale-gear", "⚙ in bottom-right");

  if (gear) {
    gear.click();
    await wait(120);
    const logItem = [...document.querySelectorAll(".scale-menu .menu-item")].find((b) =>
      /Log scale/i.test(b.textContent || ""),
    ) as HTMLButtonElement | undefined;
    if (logItem) {
      const before = logItem.classList.contains("active");
      logItem.click();
      await wait(150);
      const after = logItem.classList.contains("active");
      await check(before !== after, "scale-log-toggle", `menu Log ${before}→${after}`);
    } else {
      await check(false, "scale-log-toggle", "Log scale menu item missing");
    }
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  } else {
    await check(false, "scale-log-toggle", "gear missing");
  }

  const day = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "1D");
  if (day) {
    day.click();
    await wait(500);
    const legend = document.querySelector(".legend .sym")?.textContent || "";
    await check(/1D/.test(legend), "interval-click-1D", `legend=${legend}`);
  } else {
    await check(false, "interval-click-1D", "1D button missing", "med");
  }

  const trend =
    (document.querySelector('button.rail-btn[title="Trend Line"]') as HTMLButtonElement | null) ||
    null;
  if (trend) {
    trend.click();
    await wait(200);
    const hint = document.querySelector(".draw-hint");
    await check(!!hint, "draw-hint", hint?.textContent || "missing");
    const host = document.querySelector(".chart-host") as HTMLElement | null;
    if (host) {
      const r = host.getBoundingClientRect();
      clickAt(r.left + r.width * 0.3, r.top + r.height * 0.45);
      await wait(200);
      clickAt(r.left + r.width * 0.55, r.top + r.height * 0.35);
      await wait(500);
    }
    const status = document.querySelector(".status-bar")?.textContent || "";
    await check(/drawing/i.test(status), "draw-trend-two-click", `status=${status.slice(0, 120)}`);
  } else {
    await check(false, "draw-trend-button", "Trend Line rail missing");
  }

  const ind = [...document.querySelectorAll("button")].find((b) =>
    /Indicators/i.test(b.textContent || ""),
  );
  if (ind) {
    ind.click();
    await wait(300);
    const addTab = [...document.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Add",
    );
    addTab?.click();
    await wait(150);
    const rsi = [...document.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "RSI",
    );
    if (rsi) {
      rsi.click();
      await wait(600);
      const legend = document.querySelector(".legend")?.textContent || "";
      await check(/RSI/i.test(legend), "indicator-rsi", legend.slice(0, 100));
    } else {
      await check(false, "indicator-rsi", "RSI button missing in modal");
    }
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  } else {
    await check(false, "indicators-button", "Indicators missing");
  }

  await post("/bot-status", {
    bot: "smokerUi",
    status: fail ? "fail" : "pass",
    found: fail,
    ok,
  });

  return { ok, fail, lines };
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function clickAt(x: number, y: number) {
  const el = document.elementFromPoint(x, y);
  if (!el) return;
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"] as const) {
    el.dispatchEvent(
      new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
        view: window,
      }),
    );
  }
}
