import { TIME_RANGES } from "./timeRanges";

export type TimeRangeBarProps = {
  active: string;
  onPick: (key: string) => void;
};

/** Bottom time-range chips over the chart time axis. */
export function TimeRangeBar({ active, onPick }: TimeRangeBarProps) {
  return (
    <div className="time-axis-bar">
      {TIME_RANGES.map((t) => (
        <button
          key={t}
          type="button"
          className={active === t ? "active" : ""}
          onClick={() => onPick(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

export { TIME_RANGES, type TimeRangeKey } from "./timeRanges";
