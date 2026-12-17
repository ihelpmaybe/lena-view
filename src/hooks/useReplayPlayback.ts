import { useEffect, useRef } from "react";
import type { ReplayState } from "./useDeskState";

const BASE_MS = 600;

/** Advance replay cursor while playing; honors speed multiplier without interval churn. */
export function useReplayPlayback(
  replay: ReplayState,
  barCount: number,
  onStep: (delta: number) => void,
  onEnd: () => void,
) {
  const cursorRef = useRef(replay.cursor);
  cursorRef.current = replay.cursor;
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  useEffect(() => {
    if (!replay.enabled || !replay.playing || barCount < 2) return;
    const ms = Math.max(80, BASE_MS / Math.max(0.25, replay.speed));
    const id = window.setInterval(() => {
      if (cursorRef.current >= barCount - 1) {
        onEndRef.current();
        return;
      }
      onStepRef.current(1);
    }, ms);
    return () => window.clearInterval(id);
  }, [replay.enabled, replay.playing, replay.speed, barCount]);
}
