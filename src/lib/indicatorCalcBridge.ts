import type { Bar } from "../data/ohlc";
import { bollinger } from "./indicatorsCore.ts";
import { ichimoku } from "./indicatorsTrend.ts";
import { macd, rsi } from "./indicatorsOscCore.ts";
import type { CalculatedIndicatorEntry, ChartIndicatorJob } from "./indicatorCalculations.ts";
import type {
  IndicatorWorkerRequest,
  IndicatorWorkerResponse,
} from "./indicatorCalc.worker.ts";

const WORKER_TIMEOUT_MS = 10_000;

type PendingSlot = {
  resolve: (r: IndicatorWorkerResponse) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

let worker: Worker | null = null;
let workerFailed = false;
let nextId = 1;
const pending = new Map<number, PendingSlot>();

function failAndTerminateWorker(reason: string, markFailed: boolean): void {
  if (markFailed) workerFailed = true;
  const err = new Error(reason);
  for (const [, slot] of pending) {
    clearTimeout(slot.timer);
    slot.reject(err);
  }
  pending.clear();
  try {
    worker?.terminate();
  } catch {
    /* */
  }
  worker = null;
}

export function terminateIndicatorWorker(): void {
  failAndTerminateWorker("indicator worker terminated", false);
}

function ensureWorker(): Worker | null {
  if (workerFailed || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL("./indicatorCalc.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (ev: MessageEvent<IndicatorWorkerResponse>) => {
      const msg = ev.data;
      if (!msg || typeof msg !== "object" || typeof msg.id !== "number") return;
      const slot = pending.get(msg.id);
      if (!slot) return;
      clearTimeout(slot.timer);
      pending.delete(msg.id);
      slot.resolve(msg);
    };
    worker.onerror = () => {
      failAndTerminateWorker("indicator worker error", true);
    };
    worker.onmessageerror = () => {
      failAndTerminateWorker("indicator worker message error", true);
    };
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

function postToWorker(req: IndicatorWorkerRequest): Promise<IndicatorWorkerResponse> {
  const w = ensureWorker();
  if (!w) return Promise.reject(new Error("worker unavailable"));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!pending.delete(req.id)) return;
      reject(new Error("indicator worker timeout"));
    }, WORKER_TIMEOUT_MS);
    pending.set(req.id, { resolve, reject, timer });
    try {
      w.postMessage(req);
    } catch (e) {
      clearTimeout(timer);
      pending.delete(req.id);
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

export function indicatorWorkerUsesMainThreadOnly(): boolean {
  return workerFailed || typeof Worker === "undefined";
}

/**
 * Calculate several indicators in one worker message.
 * Null entries tell the chart builder to calculate that indicator synchronously.
 */
export async function computeChartIndicatorsAsync(
  bars: Bar[],
  jobs: ChartIndicatorJob[],
): Promise<(CalculatedIndicatorEntry | null)[]> {
  if (!jobs.length || indicatorWorkerUsesMainThreadOnly()) return jobs.map(() => null);
  const id = nextId++;
  try {
    const res = await postToWorker({ id, kind: "batch", bars, jobs });
    if (res.ok && res.kind === "batch" && Array.isArray(res.data)) {
      return jobs.map((job, i) => {
        const entry = res.data[i];
        return entry && entry.kind === job.kind ? entry : null;
      });
    }
  } catch {
    /* synchronous fallback in chart builder */
  }
  return jobs.map(() => null);
}

export async function computeRsiAsync(
  bars: Bar[],
  period: number,
): Promise<ReturnType<typeof rsi>> {
  const id = nextId++;
  try {
    const res = await postToWorker({ id, kind: "rsi", bars, period });
    if (res.ok && res.kind === "rsi") return res.data;
  } catch {
    /* fallback */
  }
  return rsi(bars, period);
}

export async function computeMacdAsync(
  bars: Bar[],
  fast: number,
  slow: number,
  signal: number,
): Promise<ReturnType<typeof macd>> {
  const id = nextId++;
  try {
    const res = await postToWorker({ id, kind: "macd", bars, fast, slow, signal });
    if (res.ok && res.kind === "macd") return res.data;
  } catch {
    /* fallback */
  }
  return macd(bars, fast, slow, signal);
}

export async function computeBollingerAsync(
  bars: Bar[],
  period: number,
  mult: number,
): Promise<ReturnType<typeof bollinger>> {
  const id = nextId++;
  try {
    const res = await postToWorker({ id, kind: "bollinger", bars, period, mult });
    if (res.ok && res.kind === "bollinger") return res.data;
  } catch {
    /* fallback */
  }
  return bollinger(bars, period, mult);
}

export async function computeIchimokuAsync(
  bars: Bar[],
  tenkan = 9,
  kijun = 26,
  senkouB = 52,
): Promise<ReturnType<typeof ichimoku>> {
  const id = nextId++;
  try {
    const res = await postToWorker({
      id,
      kind: "ichimoku",
      bars,
      tenkan,
      kijun,
      senkouB,
    });
    if (res.ok && res.kind === "ichimoku") return res.data;
  } catch {
    /* fallback */
  }
  return ichimoku(bars, tenkan, kijun, senkouB);
}
