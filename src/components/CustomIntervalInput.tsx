import { useState, type FormEvent } from "react";
import { INTERVALS } from "../data/markets";
import { intervalToSeconds } from "../data/intervals";
import type { DeskState } from "../hooks/useDeskState";
import {
  customIntervalFromParts,
  customIntervalLabel,
  loadCustomIntervals,
  storeCustomIntervals,
  type CustomTimeInterval,
} from "../lib/customInterval";
import "../styles/lena-local-features.css";

export function CustomIntervalInput({ desk }: { desk: DeskState }) {
  const initial = intervalToSeconds(desk.interval);
  const [minutes, setMinutes] = useState(String(Math.floor(initial / 60)));
  const [seconds, setSeconds] = useState(String(initial % 60));
  const [recent, setRecent] = useState(loadCustomIntervals);
  const [error, setError] = useState("");

  const select = (id: CustomTimeInterval) => {
    const secondsTotal = intervalToSeconds(id);
    const builtin = INTERVALS.find((i) => intervalToSeconds(i.id) === secondsTotal);
    desk.setInterval(builtin?.id ?? id);
    desk.setShowIntervalMenu(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const id = customIntervalFromParts(minutes, seconds);
    if (!id) {
      setError("Enter whole minutes and 0–59 seconds, totaling between 1 second and 7 days.");
      return;
    }
    if (!INTERVALS.some((i) => intervalToSeconds(i.id) === intervalToSeconds(id))) {
      const next = [id, ...loadCustomIntervals().filter((x) => x !== id)].slice(0, 8);
      if (!storeCustomIntervals(next)) {
        desk.setInterval(id);
        setError("Interval applied, but it could not be remembered in local storage.");
        return;
      }
    }
    select(id);
  };

  const remove = (id: CustomTimeInterval) => {
    const next = recent.filter((x) => x !== id);
    if (!storeCustomIntervals(next)) {
      setError("Could not update saved intervals in local storage.");
      return;
    }
    setRecent(next);
    setError("");
  };

  return (
    <div className="lf-section lf-menu">
      <h3>Custom interval</h3>
      <form className="lf-form" aria-label="Custom interval" onSubmit={submit} noValidate>
        <div className="lf-grid">
          <label>
            Minutes
            <input
              type="number"
              min="0"
              max="10080"
              step="1"
              value={minutes}
              onChange={(e) => { setMinutes(e.target.value); setError(""); }}
            />
          </label>
          <label>
            Seconds
            <input
              type="number"
              min="0"
              max="59"
              step="1"
              value={seconds}
              onChange={(e) => { setSeconds(e.target.value); setError(""); }}
            />
          </label>
        </div>
        {error && <p role="alert" className="lf-error">{error}</p>}
        <div>
          <button type="submit" className="lf-btn primary">Apply interval</button>
        </div>
      </form>
      {recent.length > 0 && (
        <ul className="lf-list" aria-label="Recent custom intervals">
          {recent.map((id) => (
            <li key={id} className="lf-row">
              <button
                type="button"
                className="lf-btn"
                aria-pressed={desk.interval === id}
                onClick={() => select(id)}
              >
                {customIntervalLabel(id)}
              </button>
              <button
                type="button"
                className="lf-btn"
                aria-label={`Remove custom interval ${customIntervalLabel(id)}`}
                onClick={() => remove(id)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
