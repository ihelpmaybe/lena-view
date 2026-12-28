import { useEffect, useState, type FormEvent } from "react";
import type { DeskAlert } from "../../lib/alerts";
import {
  CROSS_SOURCES,
  MAX_PRICE_CONDITIONS,
  describePriceCrossGroup,
  sanitizePriceCrossGroup,
  type CrossDirection,
  type CrossSource,
  type CrossTarget,
  type PriceCrossCondition,
} from "../../lib/priceCrossConditions";
import "../../styles/lena-local-features.css";

type DraftCondition = Omit<PriceCrossCondition, "level"> & { level: string };

const emptyCondition = (): DraftCondition => ({
  source: "close",
  direction: "above",
  target: "price",
  level: "",
});

type Props = {
  symbol: string;
  symbols: string[];
  currentPrice?: number;
  onSave: (alert: DeskAlert) => void;
  editing?: DeskAlert | null;
  onDoneEditing?: () => void;
};

export function PriceCrossAlertBuilder({
  symbol,
  symbols,
  currentPrice,
  onSave,
  editing,
  onDoneEditing,
}: Props) {
  const [open, setOpen] = useState(false);
  const [targetSymbol, setTargetSymbol] = useState(symbol);
  const [match, setMatch] = useState<"all" | "any">("all");
  const [conditions, setConditions] = useState<DraftCondition[]>([emptyCondition()]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    if (editing?.rule?.type === "price_cross_group") {
      setOpen(true);
      setTargetSymbol(editing.symbol);
      setMatch(editing.rule.match);
      setConditions(
        editing.rule.conditions.map((c) => ({
          ...c,
          level: c.target === "price" ? String(c.level) : "",
        })),
      );
      setName(editing.title);
      setNote(editing.details);
      setError("");
      setSaved("");
    }
  }, [editing]);

  const update = (index: number, patch: Partial<DraftCondition>) => {
    setConditions((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
    setError("");
    setSaved("");
  };

  const parseRule = () =>
    sanitizePriceCrossGroup({
      type: "price_cross_group",
      match,
      conditions: conditions.map((c) => ({
        ...c,
        level: c.target === "price" ? (c.level.trim() ? Number(c.level) : NaN) : 0,
      })),
    });

  const rule = parseRule();

  const reset = () => {
    setConditions([emptyCondition()]);
    setMatch("all");
    setName("");
    setNote("");
    setError("");
    setTargetSymbol(symbol);
    onDoneEditing?.();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!rule) {
      setError("Enter a positive price for every fixed-price condition.");
      return;
    }
    const alert: DeskAlert = {
      id:
        editing?.id ??
        `price_cross_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      symbol: targetSymbol,
      kind: "price_cross",
      title: name.trim() || "Price cross",
      status: "watching",
      enabled: true,
      line: describePriceCrossGroup(rule),
      details: note.trim() || "Local tab only — browser notification + optional sound.",
      rule,
    };
    onSave(alert);
    setSaved(`Saved alert for ${targetSymbol}.`);
    reset();
  };

  const symbolOptions = Array.from(new Set([symbol, targetSymbol, ...symbols]));

  return (
    <div className="lf-section">
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>{editing ? "Edit price-cross alert" : "Price-cross condition builder"}</summary>
        <form className="lf-form" aria-label="Price-cross condition builder" onSubmit={submit} noValidate>
          <label>
            Symbol
            <select value={targetSymbol} onChange={(e) => setTargetSymbol(e.target.value)}>
              {symbolOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          {conditions.length > 1 && (
            <label>
              Trigger when
              <select
                value={match}
                onChange={(e) => setMatch(e.target.value === "any" ? "any" : "all")}
              >
                <option value="all">All conditions are met</option>
                <option value="any">Any condition is met</option>
              </select>
            </label>
          )}
          {conditions.map((c, i) => (
            <div className="lf-card" key={i}>
              <div className="lf-grid">
                <label className="lf-field">
                  Price source
                  <select
                    aria-label={`Condition ${i + 1} price source`}
                    value={c.source}
                    onChange={(e) => update(i, { source: e.target.value as CrossSource })}
                  >
                    {CROSS_SOURCES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </label>
                <label className="lf-field">
                  Crossing
                  <select
                    aria-label={`Condition ${i + 1} crossing`}
                    value={c.direction}
                    onChange={(e) => update(i, { direction: e.target.value as CrossDirection })}
                  >
                    <option value="above">Crosses above</option>
                    <option value="below">Crosses below</option>
                    <option value="either">Crosses either way</option>
                  </select>
                </label>
              </div>
              <label>
                Compare with
                <select
                  aria-label={`Condition ${i + 1} target`}
                  value={c.target}
                  onChange={(e) => update(i, { target: e.target.value as CrossTarget })}
                >
                  <option value="price">Fixed price</option>
                  <option value="previous_close">Previous bar close</option>
                  <option value="previous_high">Previous bar high</option>
                  <option value="previous_low">Previous bar low</option>
                </select>
              </label>
              {c.target === "price" && (
                <label>
                  Price
                  <div className="lf-row">
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Condition ${i + 1} price`}
                      value={c.level}
                      onChange={(e) => update(i, { level: e.target.value })}
                    />
                    {targetSymbol === symbol &&
                      currentPrice !== undefined &&
                      Number.isFinite(currentPrice) &&
                      currentPrice > 0 && (
                        <button
                          type="button"
                          className="lf-btn"
                          onClick={() => update(i, { level: String(currentPrice) })}
                        >
                          Use current
                        </button>
                      )}
                  </div>
                </label>
              )}
              {conditions.length > 1 && (
                <div>
                  <button
                    type="button"
                    className="lf-btn"
                    aria-label={`Remove condition ${i + 1}`}
                    onClick={() => {
                      setConditions((prev) => prev.filter((_, j) => j !== i));
                      setError("");
                    }}
                  >
                    Remove condition
                  </button>
                </div>
              )}
            </div>
          ))}
          <div>
            <button
              type="button"
              className="lf-btn"
              disabled={conditions.length >= MAX_PRICE_CONDITIONS}
              onClick={() => setConditions((prev) => [...prev, emptyCondition()])}
            >
              Add condition
            </button>
          </div>
          <label>
            Alert name (optional)
            <input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Note (optional)
            <textarea maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          {rule && (
            <p className="lf-muted">
              {targetSymbol}: {describePriceCrossGroup(rule)}
            </p>
          )}
          <p className="lf-muted">
            Evaluated between consecutive bars while a chart displays the selected symbol. Triggers once.
          </p>
          {error && <p role="alert" className="lf-error">{error}</p>}
          {saved && <p role="status" className="lf-muted">{saved}</p>}
          <div className="lf-row">
            <button type="submit" className="lf-btn primary">
              {editing ? "Update alert" : "Create alert"}
            </button>
            {editing && (
              <button type="button" className="lf-btn" onClick={reset}>Cancel edit</button>
            )}
          </div>
        </form>
      </details>
    </div>
  );
}
