/// <reference lib="webworker" />
import type { Bar } from "../data/ohlc";
import { bollinger } from "./indicatorsCore.ts";
import { ichimoku } from "./indicatorsTrend.ts";
import { macd, rsi } from "./indicatorsOscCore.ts";
import {
  calculateChartIndicator,
  type CalculatedIndicatorEntry,
  type ChartIndicatorJob,
} from "./indicatorCalculations.ts";

export type IndicatorWorkerRequest =
  | { id: number; kind: "batch"; bars: Bar[]; jobs: ChartIndicatorJob[] }
  | { id: number; kind: "rsi"; bars: Bar[]; period: number }
  | {
      id: number;
      kind: "macd";
      bars: Bar[];
      fast: number;
      slow: number;
      signal: number;
    }
  | {
      id: number;
      kind: "bollinger";
      bars: Bar[];
      period: number;
      mult: number;
    }
  | {
      id: number;
      kind: "ichimoku";
      bars: Bar[];
      tenkan: number;
      kijun: number;
      senkouB: number;
    };

export type IndicatorWorkerResponse =
  | { id: number; ok: true; kind: "batch"; data: (CalculatedIndicatorEntry | null)[] }
  | { id: number; ok: true; kind: "rsi"; data: ReturnType<typeof rsi> }
  | { id: number; ok: true; kind: "macd"; data: ReturnType<typeof macd> }
  | { id: number; ok: true; kind: "bollinger"; data: ReturnType<typeof bollinger> }
  | { id: number; ok: true; kind: "ichimoku"; data: ReturnType<typeof ichimoku> }
  | { id: number; ok: false; error: string };

self.onmessage = (ev: MessageEvent<IndicatorWorkerRequest>) => {
  const msg = ev.data;
  if (!msg || typeof msg !== "object" || typeof msg.id !== "number") return;
  try {
    if (msg.kind === "batch") {
      const data = msg.jobs.map((job) => {
        try {
          return calculateChartIndicator(msg.bars, job);
        } catch {
          // Leave failed calculations to the synchronous renderer.
          return null;
        }
      });
      const out: IndicatorWorkerResponse = { id: msg.id, ok: true, kind: "batch", data };
      self.postMessage(out);
      return;
    }
    if (msg.kind === "rsi") {
      const data = rsi(msg.bars, msg.period);
      const out: IndicatorWorkerResponse = { id: msg.id, ok: true, kind: "rsi", data };
      self.postMessage(out);
      return;
    }
    if (msg.kind === "macd") {
      const data = macd(msg.bars, msg.fast, msg.slow, msg.signal);
      const out: IndicatorWorkerResponse = { id: msg.id, ok: true, kind: "macd", data };
      self.postMessage(out);
      return;
    }
    if (msg.kind === "bollinger") {
      const data = bollinger(msg.bars, msg.period, msg.mult);
      const out: IndicatorWorkerResponse = { id: msg.id, ok: true, kind: "bollinger", data };
      self.postMessage(out);
      return;
    }
    if (msg.kind === "ichimoku") {
      const data = ichimoku(msg.bars, msg.tenkan, msg.kijun, msg.senkouB);
      const out: IndicatorWorkerResponse = { id: msg.id, ok: true, kind: "ichimoku", data };
      self.postMessage(out);
      return;
    }
    const out: IndicatorWorkerResponse = {
      id: (msg as { id: number }).id,
      ok: false,
      error: "unsupported indicator kind",
    };
    self.postMessage(out);
  } catch (e) {
    const out: IndicatorWorkerResponse = {
      id: msg.id,
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    };
    self.postMessage(out);
  }
};
