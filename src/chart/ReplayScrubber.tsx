type Props = {
  enabled: boolean;
  cursor: number;
  barCount: number;
  onScrub: (index: number) => void;
};

/** Inclusive bar index scrubber on the time-axis strip (local replay). */
export function ReplayScrubber({ enabled, cursor, barCount, onScrub }: Props) {
  if (!enabled || barCount < 2) return null;
  const max = barCount - 1;
  return (
    <div className="replay-scrubber" aria-label="Replay scrubber">
      <input
        type="range"
        min={0}
        max={max}
        value={Math.min(cursor, max)}
        onChange={(e) => onScrub(Number(e.target.value))}
      />
      <span className="replay-scrubber-label">
        {cursor + 1} / {barCount}
      </span>
    </div>
  );
}