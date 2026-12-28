import { useState, type FormEvent } from "react";
import type { DeskState } from "../hooks/useDeskState";
import {
  MAX_INDICATOR_PACKS,
  listSavedIndicatorPacks,
  removeSavedIndicatorPack,
  restoreIndicatorPack,
  saveIndicatorPackFromActive,
  type SavedIndicatorPack,
} from "../lib/indicatorPacks";
import "../styles/lena-local-features.css";

export function SavedIndicatorPacks({ desk }: { desk: DeskState }) {
  const [packs, setPacks] = useState(listSavedIndicatorPacks);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const visibleCount = desk.indicators.filter((i) => i.visible !== false).length;

  const save = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    const label = name.trim();
    if (!label) {
      setError("Enter a name for this indicator pack.");
      return;
    }
    const current = listSavedIndicatorPacks();
    const exists = current.some((p) => p.label.toLowerCase() === label.toLowerCase());
    if (!exists && current.length >= MAX_INDICATOR_PACKS) {
      setError(`You can save up to ${MAX_INDICATOR_PACKS} packs. Delete one to save another.`);
      return;
    }
    const saved = saveIndicatorPackFromActive(desk.indicators, label);
    if (!saved) {
      setError("Could not save the indicator pack to local storage.");
      return;
    }
    setPacks(listSavedIndicatorPacks());
    setName("");
    setMessage(`Saved "${saved.label}".`);
  };

  const apply = (pack: SavedIndicatorPack) => {
    desk.setIndicators(restoreIndicatorPack(pack));
    setError("");
    setMessage(`Applied "${pack.label}".`);
  };

  const remove = (pack: SavedIndicatorPack) => {
    setError("");
    setMessage("");
    if (!removeSavedIndicatorPack(pack.id)) {
      setError("Could not delete the indicator pack from local storage.");
      return;
    }
    setPacks(listSavedIndicatorPacks());
    setMessage(`Deleted "${pack.label}".`);
  };

  return (
    <div className="modal-body lf-section lf-modal-body">
      <h3>My indicator packs</h3>
      <p className="lf-muted">
        Save your visible indicators and their settings in this browser. Saving with an existing
        name updates that pack. Applying a pack replaces the current indicators.
      </p>
      <form className="lf-form" onSubmit={save} aria-label="Save indicator pack">
        <div className="lf-row">
          <input
            aria-label="Indicator pack name"
            placeholder="Pack name"
            maxLength={48}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="lf-btn primary" disabled={!visibleCount}>
            Save current indicators
          </button>
        </div>
      </form>
      {!visibleCount && <p className="lf-muted">Add or show an indicator to save a pack.</p>}
      {error && <p role="alert" className="lf-error">{error}</p>}
      {message && <p role="status" className="lf-muted">{message}</p>}
      {!packs.length && <p className="lf-muted">No saved indicator packs yet.</p>}
      <ul className="lf-list">
        {packs.map((pack) => (
          <li key={pack.id} className="lf-card">
            <strong>{pack.label}</strong>
            <span className="lf-muted">{pack.blurb}</span>
            <div className="lf-row">
              <button
                type="button"
                className="lf-btn primary"
                aria-label={`Apply pack ${pack.label}`}
                onClick={() => apply(pack)}
              >
                Apply
              </button>
              <button
                type="button"
                className="lf-btn"
                aria-label={`Delete pack ${pack.label}`}
                onClick={() => remove(pack)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
