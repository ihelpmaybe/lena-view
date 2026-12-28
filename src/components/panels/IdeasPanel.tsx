import { usePersistentState, oneOf } from "../../hooks/usePersistentState";
import { useMemo, useState, type FormEvent } from "react";
import { useLocalCollection } from "../../hooks/useLocalCollection";
import {
  LOCAL_CONTENT_KEYS,
  parseLocalIdea,
  type IdeaDirection,
  type LocalIdea,
} from "../../lib/localPanelContent";
import "../../styles/lena-local-features.css";

type Draft = Pick<LocalIdea, "title" | "symbol" | "interval" | "direction" | "body">;

type Props = {
  symbol?: string;
  interval?: string;
  onOpenSymbol?: (symbol: string) => void;
  availableSymbols?: string[];
};

export function IdeasPanel({
  symbol = "BTCUSD",
  interval = "1H",
  onOpenSymbol,
  availableSymbols = [],
}: Props) {
  const { items, update } = useLocalCollection(LOCAL_CONTENT_KEYS.ideas, parseLocalIdea);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [query, setQuery] = usePersistentState("IdeasPanel.query", "");
  const [currentOnly, setCurrentOnly] = usePersistentState("IdeasPanel.currentOnly", false);
  const [direction, setDirection] = usePersistentState<IdeaDirection | "">("IdeasPanel.direction", "", oneOf<IdeaDirection | "">(["", "Long", "Short", "Neutral"]));
  const [error, setError] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => !currentOnly || i.symbol === symbol.toUpperCase())
      .filter((i) => !direction || i.direction === direction)
      .filter(
        (i) =>
          !q || [i.title, i.symbol, i.body].some((v) => v.toLowerCase().includes(q)),
      )
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }, [items, query, currentOnly, direction, symbol]);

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
      const now = new Date().toISOString();
      const previous = editing ? items.find((i) => i.id === editing) : undefined;
      const idea = parseLocalIdea({
        ...draft,
        id: editing ?? undefined,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      });
      update((current) =>
        editing ? current.map((i) => (i.id === editing ? idea : i)) : [idea, ...current],
      );
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const remove = (id: string) => {
    try {
      update((current) => current.filter((i) => i.id !== id));
      if (editing === id) close();
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section className="lf-section" aria-label="My ideas">
      <div className="lf-row" style={{ justifyContent: "space-between" }}>
        <h3>My ideas</h3>
        <button
          type="button"
          className="lf-btn primary"
          onClick={() => {
            setEditing(null);
            setDraft({ title: "", symbol, interval, direction: "Neutral", body: "" });
            setError("");
          }}
        >
          New idea
        </button>
      </div>
      <p className="lf-muted">Your trading ideas, saved in this browser.</p>

      {draft && (
        <form className="lf-form lf-card" aria-label="Idea editor" onSubmit={submit}>
          <label>
            Title
            <input required maxLength={300} value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </label>
          <div className="lf-grid">
            <label>
              Symbol
              <input required maxLength={64} value={draft.symbol} onChange={(e) => set("symbol", e.target.value)} />
            </label>
            <label>
              Interval
              <input required maxLength={30} value={draft.interval} onChange={(e) => set("interval", e.target.value)} />
            </label>
          </div>
          <label>
            Direction
            <select
              value={draft.direction}
              onChange={(e) => set("direction", e.target.value as IdeaDirection)}
            >
              <option value="Long">Long</option>
              <option value="Short">Short</option>
              <option value="Neutral">Neutral</option>
            </select>
          </label>
          <label>
            Idea
            <textarea required maxLength={10000} value={draft.body} onChange={(e) => set("body", e.target.value)} />
          </label>
          <div className="lf-row">
            <button type="submit" className="lf-btn primary">Save idea</button>
            <button type="button" className="lf-btn" onClick={close}>Cancel</button>
          </div>
        </form>
      )}

      {error && <p role="alert" className="lf-error">{error}</p>}

      {items.length > 0 && (
        <>
          <input
            aria-label="Search ideas"
            placeholder="Search ideas"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="lf-grid">
            <label className="lf-check">
              <input
                type="checkbox"
                checked={currentOnly}
                onChange={(e) => setCurrentOnly(e.target.checked)}
              />
              Only {symbol}
            </label>
            <select
              aria-label="Filter ideas by direction"
              value={direction}
              onChange={(e) => setDirection(e.target.value as IdeaDirection | "")}
            >
              <option value="">All directions</option>
              <option value="Long">Long</option>
              <option value="Short">Short</option>
              <option value="Neutral">Neutral</option>
            </select>
          </div>
        </>
      )}

      {!items.length && <p className="lf-muted">No ideas saved yet. Create your first idea.</p>}
      {items.length > 0 && !visible.length && <p className="lf-muted">No ideas match these filters.</p>}
      <ul className="lf-list">
        {visible.map((idea) => (
          <li key={idea.id} className="lf-card">
            <strong>{idea.title}</strong>
            <span className="lf-muted">
              {onOpenSymbol && availableSymbols.includes(idea.symbol) ? (
                <button
                  type="button"
                  className="lf-link"
                  title={`Open ${idea.symbol} chart`}
                  onClick={() => onOpenSymbol(idea.symbol)}
                >
                  {idea.symbol}
                </button>
              ) : (
                idea.symbol
              )}
              {" · "}
              <span className={idea.direction === "Long" ? "lf-up" : idea.direction === "Short" ? "lf-down" : ""}>
                {idea.direction}
              </span>
              {" · "}
              {idea.interval}
            </span>
            <p>{idea.body}</p>
            <span className="lf-muted">Updated {new Date(idea.updatedAt).toLocaleString()}</span>
            <div className="lf-row">
              <button
                type="button"
                className="lf-btn"
                aria-label={`Edit idea ${idea.title}`}
                onClick={() => {
                  setEditing(idea.id);
                  setDraft({
                    title: idea.title,
                    symbol: idea.symbol,
                    interval: idea.interval,
                    direction: idea.direction,
                    body: idea.body,
                  });
                  setError("");
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="lf-btn"
                aria-label={`Delete idea ${idea.title}`}
                onClick={() => remove(idea.id)}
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
