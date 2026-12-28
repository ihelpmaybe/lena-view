import { usePersistentState } from "../../hooks/usePersistentState";
import { useMemo, useState, type FormEvent } from "react";
import { useLocalCollection } from "../../hooks/useLocalCollection";
import {
  LOCAL_CONTENT_KEYS,
  fromLocalDateTimeInput,
  mergeLocalCollection,
  parseLocalNews,
  parseNewsFile,
  toLocalDateTimeInput,
  type LocalNews,
} from "../../lib/localPanelContent";
import { LocalContentImport } from "./LocalContentImport";
import "../../styles/lena-local-features.css";

const SOURCE_KEY = "lena-view.local-news-source.v1";

type Draft = Omit<LocalNews, "id">;

function loadSource(): string {
  try {
    return localStorage.getItem(SOURCE_KEY) ?? "";
  } catch {
    return "";
  }
}

function emptyDraft(source: string, symbol = ""): Draft {
  return {
    title: "",
    source: source || "Local",
    date: toLocalDateTimeInput(new Date()),
    symbol,
    summary: "",
    url: "",
  };
}

export function NewsPanel({ symbol = "" }: { symbol?: string }) {
  const { items, update } = useLocalCollection(LOCAL_CONTENT_KEYS.news, parseLocalNews);
  const [source, setSource] = useState(loadSource);
  const [sourceDraft, setSourceDraft] = useState(loadSource);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [query, setQuery] = usePersistentState("NewsPanel.query", "");
  const [currentOnly, setCurrentOnly] = usePersistentState("NewsPanel.currentOnly", false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((n) => !currentOnly || !symbol || n.symbol === symbol.toUpperCase())
      .filter(
        (n) =>
          !q ||
          [n.title, n.source, n.summary, n.symbol].some((v) => v.toLowerCase().includes(q)),
      )
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  }, [items, query, currentOnly, symbol]);

  const set = (key: keyof Draft, value: string) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    try {
      const news = parseLocalNews({
        ...draft,
        id: editing ?? undefined,
        date: fromLocalDateTimeInput(draft.date),
      });
      update((current) =>
        editing ? current.map((n) => (n.id === editing ? news : n)) : [news, ...current],
      );
      setDraft(null);
      setEditing(null);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const remove = (id: string) => {
    try {
      update((current) => current.filter((n) => n.id !== id));
      if (editing === id) {
        setEditing(null);
        setDraft(null);
      }
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const saveSource = (e: FormEvent) => {
    e.preventDefault();
    try {
      const next = sourceDraft.trim();
      localStorage.setItem(SOURCE_KEY, next);
      setSource(next);
      setError("");
      setMessage(next ? `News source set to "${next}".` : "Imported files will use their own source names.");
    } catch {
      setError("Could not save the news source to local storage.");
    }
  };

  return (
    <div>
      <section className="lf-section" aria-label="Local news">
        <div className="lf-row" style={{ justifyContent: "space-between" }}>
          <h3>Local news</h3>
          <button
            type="button"
            className="lf-btn primary"
            onClick={() => {
              setEditing(null);
              setDraft(emptyDraft(source, currentOnly ? symbol : ""));
              setError("");
            }}
          >
            Add news
          </button>
        </div>
        <p className="lf-muted">News saved in this browser. Import a local JSON, RSS, or Atom file.</p>

        <details>
          <summary>Configure news source</summary>
          <div className="lf-form">
            <form className="lf-form" onSubmit={saveSource}>
              <label>
                Source name
                <input
                  maxLength={120}
                  placeholder="Use the name in the imported file"
                  value={sourceDraft}
                  onChange={(e) => setSourceDraft(e.target.value)}
                />
              </label>
              <div>
                <button type="submit" className="lf-btn">Save source</button>
              </div>
            </form>
            <LocalContentImport
              label="Import news file"
              accept=".json,.xml,.rss,.atom,application/json,application/xml,text/xml,application/rss+xml,application/atom+xml"
              parse={(content) => parseNewsFile(content, source)}
              onImport={(rows, replace) =>
                update((current) => mergeLocalCollection(current, rows, replace))
              }
              items={items}
              filename="lena-news.json"
              example={[
                {
                  title: "Market update",
                  source: "My notes",
                  date: "2026-01-05T14:30:00Z",
                  symbol: "BTCUSD",
                  summary: "Summary of the news",
                  url: "",
                },
              ]}
            />
          </div>
        </details>

        {draft && (
          <form className="lf-form lf-card" aria-label="News editor" onSubmit={submit}>
            <label>
              Headline
              <input required maxLength={300} value={draft.title} onChange={(e) => set("title", e.target.value)} />
            </label>
            <div className="lf-grid">
              <label>
                Source
                <input maxLength={120} value={draft.source} onChange={(e) => set("source", e.target.value)} />
              </label>
              <label>
                Symbol (optional)
                <input maxLength={64} value={draft.symbol} onChange={(e) => set("symbol", e.target.value)} />
              </label>
            </div>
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
              Summary
              <textarea maxLength={5000} value={draft.summary} onChange={(e) => set("summary", e.target.value)} />
            </label>
            <label>
              Link (optional)
              <input type="url" maxLength={2000} value={draft.url} onChange={(e) => set("url", e.target.value)} />
            </label>
            <div className="lf-row">
              <button type="submit" className="lf-btn primary">Save news</button>
              <button
                type="button"
                className="lf-btn"
                onClick={() => { setDraft(null); setEditing(null); setError(""); }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {error && <p role="alert" className="lf-error">{error}</p>}
        {message && <p role="status" className="lf-muted">{message}</p>}

        {items.length > 0 && (
          <>
            <input
              aria-label="Search news"
              placeholder="Search news"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {symbol && (
              <label className="lf-check">
                <input
                  type="checkbox"
                  checked={currentOnly}
                  onChange={(e) => setCurrentOnly(e.target.checked)}
                />
                Only news for {symbol}
              </label>
            )}
          </>
        )}

        {!items.length && <p className="lf-muted">No news yet. Add a headline or import a file.</p>}
        {items.length > 0 && !visible.length && <p className="lf-muted">No news matches these filters.</p>}
        <ul className="lf-list">
          {visible.map((n) => (
            <li className="lf-card" key={n.id}>
              <span className="lf-muted">
                {n.source} · {new Date(n.date).toLocaleString()}
                {n.symbol ? ` · ${n.symbol}` : ""}
              </span>
              <strong>{n.title}</strong>
              {n.summary && <p>{n.summary}</p>}
              {n.url && (
                <a href={n.url} target="_blank" rel="noopener noreferrer">Open article</a>
              )}
              <div className="lf-row">
                <button
                  type="button"
                  className="lf-btn"
                  aria-label={`Edit news ${n.title}`}
                  onClick={() => {
                    setEditing(n.id);
                    setDraft({
                      title: n.title,
                      source: n.source,
                      date: toLocalDateTimeInput(n.date),
                      symbol: n.symbol,
                      summary: n.summary,
                      url: n.url,
                    });
                    setError("");
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="lf-btn"
                  aria-label={`Delete news ${n.title}`}
                  onClick={() => remove(n.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
