/**
 * Mock websocket tick feeder — local synthetic prints only (no real socket / broker).
 */
import { createTickBarBucket, type TradeTick } from "../feeds/tickBucket";
import type { Bar } from "../data/ohlc";

export type MockWebsocketHandlers = {
  onTick?: (tick: TradeTick) => void;
  onBar?: (bar: Bar, closed?: Bar) => void;
  onStatus?: (status: "connecting" | "open" | "closed") => void;
};

export type MockWebsocketOptions = {
  /** Starting mid price. */
  seedPrice?: number;
  /** Tick interval ms (default 250). */
  intervalMs?: number;
  /** Bar interval for bucket aggregation (default "1m"). */
  barInterval?: string;
  /** Relative wobble per tick (default 0.0004). */
  volatility?: number;
};

export type MockWebsocketFeeder = {
  readonly kind: "mock-websocket";
  start(): void;
  stop(): void;
  isRunning(): boolean;
  /** Last aggregated open bucket (if any). */
  peekBar(): Bar | null;
};

/**
 * Pretend WS that emits local ticks on a timer.
 * Label UI as mock — this never opens a network socket.
 */
export function createMockWebsocketTickFeeder(
  handlers: MockWebsocketHandlers = {},
  options: MockWebsocketOptions = {},
): MockWebsocketFeeder {
  const intervalMs =
    options.intervalMs != null && Number.isFinite(options.intervalMs)
      ? Math.max(50, options.intervalMs)
      : 250;
  const vol =
    options.volatility != null && Number.isFinite(options.volatility) && options.volatility >= 0
      ? options.volatility
      : 0.0004;
  const bucket = createTickBarBucket(options.barInterval ?? "1m");
  let price =
    options.seedPrice != null && Number.isFinite(options.seedPrice) && options.seedPrice > 0
      ? options.seedPrice
      : 100;
  let timer: ReturnType<typeof setInterval> | null = null;
  let running = false;

  function emitOne() {
    const wobble = price * vol * (Math.random() > 0.5 ? 1 : -1);
    price = Math.max(1e-8, price + wobble);
    const tick: TradeTick = {
      time: Math.floor(Date.now() / 1000),
      price,
      size: Math.floor(1 + Math.random() * 20),
    };
    handlers.onTick?.(tick);
    const { bar, closedBar } = bucket.push(tick);
    handlers.onBar?.(bar, closedBar);
  }

  return {
    kind: "mock-websocket",
    start() {
      if (running) return;
      running = true;
      handlers.onStatus?.("connecting");
      handlers.onStatus?.("open");
      timer = globalThis.setInterval(emitOne, intervalMs);
    },
    stop() {
      if (timer != null) {
        globalThis.clearInterval(timer);
        timer = null;
      }
      if (running) {
        running = false;
        handlers.onStatus?.("closed");
      }
    },
    isRunning() {
      return running;
    },
    peekBar() {
      return bucket.peek();
    },
  };
}
