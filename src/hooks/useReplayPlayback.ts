import { useEffect } from "react";
import type { ReplayState } from "./useDeskState";

const BASE_MS = 600;

/** Advance replay cursor while playing; honors speed multiplier. */
export function useReplayPlayback(
  replay: ReplayState,
  barCount: number,
  onStep: (delta: number) => void,
  onEnd: () => void,
) {
  useEffect(() => {
    if (!replay.enabled || !replay.playing || barCount < 2) return;
    const ms = Math.max(80, BASE_MS / Math.max(0.25, replay.speed));
    const id = window.setInterval(() => {
      if (replay.cursor >= barCount - 1) {
        onEnd();
        return;
      }
      onStep(1);
    }, ms);
    return () => clearInterval(id);
  }, [replay.enabled, replay.playing, replay.speed, replay.cursor, barCount, onStep, onEnd]);
}