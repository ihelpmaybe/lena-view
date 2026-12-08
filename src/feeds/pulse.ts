import type { BarFeed, BarFeedRequest } from "./types";

export type PulseBarFeedOptions = {
  /** Host-injected RPC (never shipped with a personal URL in this repo). */
  rpcUrl?: string;
  /** Optional offline fixture key — sibling adapters may map symbol → fixture. */
  fixtureKey?: string;
};

export const PULSE_BAR_FEED_STUB_NOTE =
  "createPulseBarFeed returns no bars in-core; optional Pulse/DEX hosts use HTTP JSON or a sibling package.";

/**
 * Optional PulseChain candle rail behind the same `BarFeed` contract.
 * Core desk keeps this stub so CI and cold open stay RPC-free.
 */
export function createPulseBarFeed(_opts?: PulseBarFeedOptions): BarFeed {
  return async (_request: BarFeedRequest) => [];
}