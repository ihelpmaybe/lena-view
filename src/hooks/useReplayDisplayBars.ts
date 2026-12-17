import { useMemo } from "react";
import type { Bar } from "../data/ohlc";
import type { ReplayState } from "./useDeskState";

/** Slice series during replay when future bars should stay hidden. */
export function useReplayDisplayBars(fullBars: Bar[], replay: ReplayState): Bar[] {
  return useMemo(() => {
    if (!fullBars.length) return fullBars;
    if (!replay.enabled || !replay.hideFuture) return fullBars;
    const cursor = Number.isFinite(replay.cursor) ? Math.floor(replay.cursor) : 0;
    const end = Math.min(Math.max(0, cursor), fullBars.length - 1);
    return fullBars.slice(0, end + 1);
  }, [fullBars, replay.enabled, replay.hideFuture, replay.cursor]);
}