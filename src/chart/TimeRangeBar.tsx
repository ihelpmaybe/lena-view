type Props = {
  active: string;
  onPick: (key: string) => void;
};

const RANGES = ["1D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "All"] as const;

/** Bottom time-range chips over the chart time axis. */
export function TimeRangeBar({ active, onPick }: Props) {
  return (
    <div className="time-axis-bar">
      {RANGES.map((t) => (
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

export { RANGES as TIME_RANGES };
