import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_REPLAY, type ReplayState } from "./deskTypes";
import { usePersistentState } from "./usePersistentState";

export const REPLAY_SPEED_MIN = 0.25;
export const REPLAY_SPEED_MAX = 20;

function clampSpeed(speed: number, fallback: number): number {
  if (!Number.isFinite(speed)) return fallback;
  return Math.min(REPLAY_SPEED_MAX, Math.max(REPLAY_SPEED_MIN, speed));
}

function clampCursor(cursor: number, barCount: number, fallback: number): number {
  if (!Number.isFinite(cursor)) return fallback;
  const rounded = Math.round(cursor);
  if (barCount <= 0) return Math.max(0, rounded);
  return Math.min(barCount - 1, Math.max(0, rounded));
}

export function useDeskReplay(seriesKey?: string) {
  const [replayBarCount, setReplayBarCount] = useState(0);
  const [replay, setReplay] = usePersistentState<ReplayState>("replay", DEFAULT_REPLAY, (value) => {
    if (!value || typeof value !== "object") return undefined;
    const r = value as ReplayState;
    if (typeof r.enabled !== "boolean" || typeof r.hideFuture !== "boolean" ||
        !Number.isFinite(r.cursor) || !Number.isFinite(r.speed)) return undefined;
    return {
      enabled: r.enabled,
      playing: false,
      cursor: Math.max(0, Math.round(r.cursor)),
      speed: clampSpeed(r.speed, DEFAULT_REPLAY.speed),
      hideFuture: r.hideFuture,
    };
  });
  const prevSeriesKeyRef = useRef<string | undefined>(seriesKey);

  // Reset replay cleanly when the user switches symbol, interval, or CSV source.
  useEffect(() => {
    if (prevSeriesKeyRef.current === seriesKey) return;
    prevSeriesKeyRef.current = seriesKey;
    setReplay((r) => (r.enabled || r.playing ? DEFAULT_REPLAY : r));
  }, [seriesKey]);

  const patchReplay = useCallback(
    (patch: Partial<ReplayState>) => {
      setReplay((r) => {
        const next: ReplayState = { ...r, ...patch };
        if (patch.speed !== undefined) {
          next.speed = clampSpeed(patch.speed, r.speed);
        }
        if (patch.cursor !== undefined) {
          next.cursor = clampCursor(patch.cursor, replayBarCount, r.cursor);
        }
        return next;
      });
    },
    [replayBarCount],
  );

  const enableReplay = useCallback(() => {
    setReplay((r) => {
      if (r.enabled || replayBarCount <= 0) return r;
      const start = replayBarCount > 4 ? Math.floor(replayBarCount * 0.25) : 0;
      return { ...r, enabled: true, playing: false, cursor: start };
    });
  }, [replayBarCount]);

  const replayStep = useCallback(
    (delta: number) => {
      if (!Number.isFinite(delta)) return;
      setReplay((r) => {
        if (replayBarCount <= 0) return r;
        const step = Math.trunc(delta);
        const next = Math.min(replayBarCount - 1, Math.max(0, r.cursor + step));
        if (r.enabled && !r.playing && next === r.cursor) return r;
        return { ...r, enabled: true, playing: false, cursor: next };
      });
    },
    [replayBarCount],
  );

  const replayTogglePlay = useCallback(() => {
    setReplay((r) => {
      if (replayBarCount <= 0) return r;
      const enabled = true;
      if (r.playing) return { ...r, enabled, playing: false };
      const cursor =
        r.cursor >= replayBarCount - 1
          ? Math.max(0, Math.floor(replayBarCount * 0.25))
          : Math.max(0, r.cursor);
      return { ...r, enabled, playing: replayBarCount > 1, cursor };
    });
  }, [replayBarCount]);

  const replayExit = useCallback(() => {
    setReplay({
      ...DEFAULT_REPLAY,
      cursor: replayBarCount > 0 ? replayBarCount - 1 : 0,
    });
  }, [replayBarCount]);

  return {
    replay,
    setReplay,
    patchReplay,
    enableReplay,
    replayStep,
    replayTogglePlay,
    replayExit,
    replayBarCount,
    setReplayBarCount,
  };
}
