import { usePersistentState, oneOf } from "../../hooks/usePersistentState";
import { useMemo, useState, type FormEvent } from "react";
import { useLocalCollection } from "../../hooks/useLocalCollection";
import {
  LOCAL_CONTENT_KEYS,
  fromLocalDateTimeInput,
  mergeLocalCollection,
  parseLocalCalendarEvent,
  parseLocalCollection,
  toLocalDateTimeInput,
  type Impact,
  type LocalCalendarEvent,
} from "../../lib/localPanelContent";
import { LocalContentImport } from "./LocalContentImport";
import "../../styles/lena-local-features.css";

type Draft = Omit<LocalCalendarEvent, "id">;

const impactLabels: Record<Impact, string> = {
  high: "High",
  med: "Medium",
  low: "Low",
};

export function CalendarPanel() {
  const { items, update } = useLocalCollection(
    LOCAL_CONTENT_KEYS.calendar,
    parseLocalCalendarEvent,
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [impact, setImpact] = usePersistentState<Impact | "">("CalendarPanel.impact", "", oneOf<Impact | "">(["", "high", "med", "low"]));
  const [day, setDay] = usePersistentState("CalendarPanel.day", "");
  const [error, setError] = useState("");

  const visible = useMemo(
    () =>
      items
        .filter((e) => !impact || e.impact === impact)
        .filter((e) => !day || toLocalDateTimeInput(e.date).slice(0, 10) === day)
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date)),
    [items, impact, day],
  );

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));

  const close = () => {
    setDraft(null);
    setEditing(null);
    setError("");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    try {
      const event = parseLocalCalendarEvent({
        ...draft,
        id: editing ?? undefined,
        date: fromLocalDateTimeInput(draft.date),
      });
      update((current) =>
        editing ? current.map((c) => (c.id === editing ? event : c)) : [...current, event],
      );
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const remove = (id: string) => {
    try {
      update((current) => current.filter((e) => e.id !== id));
      if (editing === id) close();
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section className="lf-section" aria-label="Local calendar">
      <div className="lf-row" style={{ justifyContent: "space-between" }}>
        <h3>Local calendar</h3>
        <button
          type="button"
          className="lf-btn primary"
          onClick={() => {
            setEditing(null);
            setDraft({
              title: "",
              date: day ? `${day}T09:00` : toLocalDateTimeInput(new Date()),
              impact: "med",
              actual: "",
              forecast: "",
              prior: "",
            });
            setError("");
          }}
        >
          Add event
        </button>
      </div>
      <p className="lf-muted">Events saved in this browser. Times are shown in your local timezone.</p>

      <details>
        <summary>Import or export events</summary>
        <LocalContentImport
          label="Import calendar JSON"
          parse={(content) => {
            let parsed: unknown;
            try {
              parsed = JSON.parse(content.replace(/^\uFEFF/, ""));
            } catch {
              throw new Error("The calendar file contains invalid JSON.");
            }
            return parseLocalCollection(parsed, parseLocalCalendarEvent);
          }}
          onImport={(rows, replace) =>
            update((current) => mergeLocalCollection(current, rows, replace))
          }
          items={items}
          filename="lena-calendar.json"
          example={[
            {
              title: "Earnings release",
              date: "2026-01-05T14:30:00Z",
              impact: "high",
              actual: "",
              forecast: "",
              prior: "",
            },
          ]}
        />
      </details>

      {draft && (
        <form className="lf-form lf-card" aria-label="Calendar event editor" onSubmit={submit}>
          <label>
            Event
            <input required maxLength={300} value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </label>
          <label>
            Date and time
            <input
              required
              type="datetime-local"
              value={draft.date}
              onChange={(e) => set("date", e.target.value)}
            />
          </label>
          <label>
            Impact
            <select value={draft.impact} onChange={(e) => set("impact", e.target.value as Impact)}>
              <option value="high">High</option>
              <option value="med">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>
          <div className="lf-grid">
            <label>
              Actual
              <input maxLength={100} value={draft.actual} onChange={(e) => set("actual", e.target.value)} />
            </label>
            <label>
              Forecast
              <input maxLength={100} value={draft.forecast} onChange={(e) => set("forecast", e.target.value)} />
            </label>
            <label>
              Prior
              <input maxLength={100} value={draft.prior} onChange={(e) => set("prior", e.target.value)} />
            </label>
          </div>
          <div className="lf-row">
            <button type="submit" className="lf-btn primary">Save event</button>
            <button type="button" className="lf-btn" onClick={close}>Cancel</button>
          </div>
        </form>
      )}

      {error && <p role="alert" className="lf-error">{error}</p>}

      {items.length > 0 && (
        <div className="lf-grid">
          <label className="lf-field">
            Filter by date
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
          <label className="lf-field">
            Filter by impact
            <select value={impact} onChange={(e) => setImpact(e.target.value as Impact | "")}>
              <option value="">All impacts</option>
              <option value="high">High</option>
              <option value="med">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>
        </div>
      )}

      {!items.length && <p className="lf-muted">No scheduled events. Add an event or import a file.</p>}
      {items.length > 0 && !visible.length && <p className="lf-muted">No events match these filters.</p>}
      <ul className="lf-list">
        {visible.map((e) => (
          <li key={e.id} className="lf-card">
            <span className="lf-muted">
              {new Date(e.date).toLocaleString()} ·{" "}
              <span className={`impact ${e.impact}`} aria-hidden="true" /> {impactLabels[e.impact]} impact
            </span>
            <strong>{e.title}</strong>
            {(e.actual || e.forecast || e.prior) && (
              <span className="lf-muted">
                Actual: {e.actual || "—"} · Forecast: {e.forecast || "—"} · Prior: {e.prior || "—"}
              </span>
            )}
            <div className="lf-row">
              <button
                type="button"
                className="lf-btn"
                aria-label={`Edit event ${e.title}`}
                onClick={() => {
                  setEditing(e.id);
                  setDraft({
                    title: e.title,
                    date: toLocalDateTimeInput(e.date),
                    impact: e.impact,
                    actual: e.actual,
                    forecast: e.forecast,
                    prior: e.prior,
                  });
                  setError("");
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="lf-btn"
                aria-label={`Delete event ${e.title}`}
                onClick={() => remove(e.id)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
