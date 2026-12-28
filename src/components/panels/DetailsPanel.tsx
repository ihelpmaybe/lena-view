import { useMemo, useState, type FormEvent } from "react";
import { defaultBarFeed } from "../../feeds";
import type { DeskState } from "../../hooks/useDeskState";
import { useReplayDisplayBars } from "../../hooks/useReplayDisplayBars";
import { useSymbolBarsState } from "../../hooks/useSeriesBars";
import { localizationForTimezone } from "../../lib/chartLocalization";
import { fmtCompact, fmtPrice } from "../../lib/format";
import {
  SYMBOL_METADATA_FIELDS,
  loadSymbolMetadataOverrides,
  saveSymbolMetadataOverrides,
  summarizeSymbolBars,
  symbolMetadata,
  type SymbolMetadataOverrides,
} from "../../lib/symbolMetadata";
import type { Time } from "../../chart/canvasChart";
import "../../styles/lena-local-features.css";

type Props = { desk: DeskState };

export function DetailsPanel({ desk }: Props) {
  const s = desk.symbol;
  return (
    <div>
      <div className="detail-block">
        <div className="detail-title">
          {s.symbol} · {s.name}
        </div>
        <div className="detail-grid">
          <div className="detail-cell">
            <label>Last</label>
            <div>{fmtPrice(s.last)}</div>
          </div>
          <div className="detail-cell">
            <label>Change</label>
            {(() => {
              const chg = Number.isFinite(s.changePct) ? s.changePct : 0;
              return (
                <div className={chg >= 0 ? "watch-chg up" : "watch-chg dn"}>
                  {chg >= 0 ? "+" : ""}
                  {chg.toFixed(2)}%
                </div>
              );
            })()}
          </div>
          <div className="detail-cell">
            <label>Open</label>
            <div>{fmtPrice(Number.isFinite(desk.ohlc.o) && desk.ohlc.o > 0 ? desk.ohlc.o : s.last)}</div>
          </div>
          <div className="detail-cell">
            <label>High</label>
            <div>{fmtPrice(Number.isFinite(desk.ohlc.h) && desk.ohlc.h > 0 ? desk.ohlc.h : s.last)}</div>
          </div>
          <div className="detail-cell">
            <label>Low</label>
            <div>{fmtPrice(Number.isFinite(desk.ohlc.l) && desk.ohlc.l > 0 ? desk.ohlc.l : s.last)}</div>
          </div>
          <div className="detail-cell">
            <label>Volume</label>
            <div>
              {Number.isFinite(desk.ohlc.v) && desk.ohlc.v > 0
                ? desk.ohlc.v.toLocaleString()
                : "—"}
            </div>
          </div>
          <div className="detail-cell">
            <label>Exchange</label>
            <div>{s.exchange}</div>
          </div>
          <div className="detail-cell">
            <label>Interval</label>
            <div>{desk.interval}</div>
          </div>
        </div>
      </div>
      <SymbolMetadataSection key={s.symbol} desk={desk} />
      <SymbolSeriesSection key={`${s.symbol}|${desk.interval}|${desk.csvLabel ?? ""}`} desk={desk} />
    </div>
  );
}

function SymbolMetadataSection({ desk }: Props) {
  const s = desk.symbol;
  const base = useMemo(() => symbolMetadata(s), [s]);
  const [overrides, setOverrides] = useState<SymbolMetadataOverrides>(() =>
    loadSymbolMetadataOverrides(s.symbol),
  );
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SymbolMetadataOverrides>({});
  const [error, setError] = useState("");
  const meta = { ...base, ...overrides };

  const save = (e: FormEvent) => {
    e.preventDefault();
    try {
      const next: SymbolMetadataOverrides = {};
      for (const { key } of SYMBOL_METADATA_FIELDS) {
        const value = draft[key]?.trim() ?? "";
        if (value && value !== base[key]) next[key] = value;
      }
      saveSymbolMetadataOverrides(s.symbol, next);
      setOverrides(loadSymbolMetadataOverrides(s.symbol));
      setEditing(false);
      setError("");
    } catch {
      setError("Could not save symbol metadata to local storage.");
    }
  };

  const reset = () => {
    try {
      saveSymbolMetadataOverrides(s.symbol, {});
      setOverrides({});
      setEditing(false);
      setError("");
    } catch {
      setError("Could not reset symbol metadata in local storage.");
    }
  };

  return (
    <section className="lf-section lf-bordered" aria-label="Symbol metadata">
      <h3>Symbol information</h3>
      {meta.description && <p>{meta.description}</p>}
      <dl className="lf-meta">
        <dt>Ticker</dt>
        <dd>{s.symbol}</dd>
        {SYMBOL_METADATA_FIELDS.filter((f) => f.key !== "description").map(({ key, label }) => (
          <div key={key} style={{ display: "contents" }}>
            <dt>{label}</dt>
            <dd>{meta[key]}</dd>
          </div>
        ))}
      </dl>
      {Object.keys(overrides).length > 0 && (
        <p className="lf-muted">Includes metadata saved locally in this browser.</p>
      )}
      {editing ? (
        <form className="lf-form" onSubmit={save} aria-label="Edit symbol metadata">
          {SYMBOL_METADATA_FIELDS.map(({ key, label }) => (
            <label key={key}>
              {label}
              {key === "description" ? (
                <textarea
                  maxLength={500}
                  value={draft[key] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                />
              ) : (
                <input
                  maxLength={120}
                  value={draft[key] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                />
              )}
            </label>
          ))}
          <div className="lf-row">
            <button type="submit" className="lf-btn primary">Save metadata</button>
            <button type="button" className="lf-btn" onClick={() => { setEditing(false); setError(""); }}>
              Cancel
            </button>
            <button type="button" className="lf-btn" onClick={reset}>Reset to defaults</button>
          </div>
        </form>
      ) : (
        <div>
          <button
            type="button"
            className="lf-btn"
            onClick={() => {
              const next: SymbolMetadataOverrides = {};
              for (const { key } of SYMBOL_METADATA_FIELDS) {
                next[key] = meta[key] === "—" ? "" : meta[key];
              }
              setDraft(next);
              setEditing(true);
            }}
          >
            Edit metadata
          </button>
        </div>
      )}
      {error && <p role="alert" className="lf-error">{error}</p>}
    </section>
  );
}

function SymbolSeriesSection({ desk }: Props) {
  const { bars: fullBars, error, retry } = useSymbolBarsState(
    desk.symbol,
    desk.interval,
    desk.barFeed,
  );
  const bars = useReplayDisplayBars(fullBars, desk.replay);
  const summary = useMemo(() => summarizeSymbolBars(bars), [bars]);
  const formatter = useMemo(
    () => localizationForTimezone(desk.chartTimeZone).timeFormatter,
    [desk.chartTimeZone],
  );
  const source = desk.csvLabel
    ? `Imported CSV: ${desk.csvLabel}`
    : desk.barFeed === defaultBarFeed
      ? "Built-in local fixtures / synthetic data"
      : "Configured bar feed";

  return (
    <section className="lf-section lf-bordered" aria-label="Loaded series">
      <h3>Loaded series</h3>
      <dl className="lf-meta">
        <dt>Data source</dt>
        <dd>{source}</dd>
        <dt>Chart interval</dt>
        <dd>{desk.interval}</dd>
        {summary && (
          <>
            <dt>Bars</dt>
            <dd>{summary.count.toLocaleString()}</dd>
            <dt>First bar</dt>
            <dd>{formatter(summary.firstTime as Time)}</dd>
            <dt>Last bar</dt>
            <dd>{formatter(summary.lastTime as Time)}</dd>
            <dt>Range high</dt>
            <dd>{fmtPrice(summary.high)}</dd>
            <dt>Range low</dt>
            <dd>{fmtPrice(summary.low)}</dd>
            <dt>Total volume</dt>
            <dd>{fmtCompact(summary.volume)}</dd>
            <dt>Average volume</dt>
            <dd>{fmtCompact(summary.averageVolume)}</dd>
          </>
        )}
      </dl>
      {error ? (
        <div role="alert" className="lf-error">
          Could not load series: {error}{" "}
          <button type="button" className="lf-btn" onClick={retry}>Retry</button>
        </div>
      ) : !summary ? (
        <p className="lf-muted">No bars currently loaded.</p>
      ) : null}
    </section>
  );
}
