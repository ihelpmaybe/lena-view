import { useCallback, useState } from "react";
import { DEFAULT_REPLAY, type ReplayState } from "./deskTypes";

export function useDeskReplay() {
  const [replayBarCount, setReplayBarCount] = useState(0);
  const [replay, setReplay] = useState<ReplayState>(DEFAULT_REPLAY);

  const patchReplay = useCallback((patch: Partial<ReplayState>) => {
    setReplay((r) => ({ ...r, ...patch }));
  }, []);

  const enableReplay = useCallback(() => {
    setReplay((r) => {
      if (r.enabled) return r;
      const start = replayBarCount > 4 ? Math.floor(replayBarCount * 0.25) : 0;
      return { ...r, enabled: true, playing: false, cursor: start };
    });
  }, [replayBarCount]);

  const replayStep = useCallback(
    (delta: number) => {
      setReplay((r) => {
        if (!replayBarCount) return r;
        const next = Math.min(replayBarCount - 1, Math.max(0, r.cursor + delta));
        return { ...r, enabled: true, playing: false, cursor: next };
      });
    },
    [replayBarCount],
  );

  const replayTogglePlay = useCallback(() => {
    setReplay((r) => {
      if (!replayBarCount) return r;
      const enabled = true;
      if (r.playing) return { ...r, enabled, playing: false };
      const cursor =
        r.cursor >= replayBarCount - 1
          ? Math.max(0, Math.floor(replayBarCount * 0.25))
          : r.cursor;
      return { ...r, enabled, playing: true, cursor };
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
