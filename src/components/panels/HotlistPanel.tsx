import { usePersistentState, oneOf } from "../../hooks/usePersistentState";
import { useEffect, useMemo, useState } from "react";
import type { Bar } from "../../data/ohlc";
import type { WatchItem } from "../../data/markets";
import { createDefaultBarFeed, defaultBarFeed } from "../../feeds";
import type { DeskState } from "../../hooks/useDeskState";
import { fmtCompact, fmtPrice } from "../../lib/format";
import {
  moverFromBars,
  rankMarketMovers,
  type MarketMover,
  type MoverCategory,
} from "../../lib/localMarketMovers";
import "../../styles/lena-local-features.css";

type Props = { desk: DeskState };

const CATEGORIES: { id: MoverCategory; label: string }[] = [
  { id: "active", label: "Biggest moves" },
  { id: "gainers", label: "Gainers" },
  { id: "losers", label: "Losers" },
  { id: "volume", label: "Volume" },
];

export function HotlistPanel({ desk }: Props) {
  const [category, setCategory] = usePersistentState<MoverCategory>("HotlistPanel.category", "active", oneOf(CATEGORIES.map((c) => c.id)));
  const [lookback, setLookback] = usePersistentState("HotlistPanel.lookback", 1);
  const [exchange, setExchange] = usePersistentState("HotlistPanel.exchange", "");
  const [minChange, setMinChange] = usePersistentState("HotlistPanel.minChange", "");
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<{
    key: string;
    rows: { item: WatchItem; bars: Bar[] }[];
    failed: number;
  } | null>(null);

  const { watchlist, barFeed, interval } = desk;
  const requestKey = `${interval}|${refresh}`;

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    setData(null);
    void Promise.all(
      watchlist.map(async (item) => {
        try {
          const feed =
            barFeed === defaultBarFeed ? createDefaultBarFeed({ seedPrice: item.last }) : barFeed;
          const bars = await feed({ symbol: item.symbol, interval, signal: controller.signal });
          return { item, bars: Array.isArray(bars) ? bars : [] };
        } catch {
          return null;
        }
      }),
    ).then((results) => {
      if (cancelled) return;
      setData({
        key: `${interval}|${refresh}`,
        rows: results.filter((r): r is { item: WatchItem; bars: Bar[] } => r !== null),
        failed: results.filter((r) => r === null).length,
      });
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [watchlist, barFeed, interval, refresh]);

  const exchanges = useMemo(
    () => Array.from(new Set(watchlist.map((w) => w.exchange))).sort(),
    [watchlist],
  );
  const selectedExchange = exchanges.includes(exchange) ? exchange : "";

  const movers = useMemo(() => {
    if (!data) return [];
    return data.rows
      .map(({ item, bars }) => moverFromBars(item, bars, lookback))
      .filter((m): m is MarketMover => m !== null);
  }, [data, lookback]);

  const ranked = useMemo(
    () => rankMarketMovers(movers, category, selectedExchange, Number(minChange)),
    [movers, category, selectedExchange, minChange],
  );

  if (!watchlist.length) {
    return <div className="tree-empty">No symbols in watchlist</div>;
  }

  const loading = !data || data.key !== requestKey;

  return (
    <section className="lf-section" aria-label="Local market movers">
      <div className="lf-row" style={{ justifyContent: "space-between" }}>
        <h3>Market movers</h3>
        <button
          type="button"
          className="lf-btn"
          disabled={loading}
          onClick={() => setRefresh((n) => n + 1)}
        >
          Refresh
        </button>
      </div>
      <div className="lf-row" role="group" aria-label="Market mover category">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className="lf-btn"
            aria-pressed={category === c.id}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="lf-grid">
        <label className="lf-field">
          Period
          <select value={lookback} onChange={(e) => setLookback(Number(e.target.value))}>
            {[1, 5, 10, 20, 50].map((n) => (
              <option key={n} value={n}>
                {n} × {interval} {n === 1 ? "bar" : "bars"}
              </option>
            ))}
          </select>
        </label>
        <label className="lf-field">
          Exchange
          <select value={selectedExchange} onChange={(e) => setExchange(e.target.value)}>
            <option value="">All exchanges</option>
            {exchanges.map((ex) => (
              <option key={ex} value={ex}>{ex}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="lf-field">
        Minimum absolute change (%)
        <input
          type="number"
          min="0"
          step="any"
          placeholder="0"
          value={minChange}
          onChange={(e) => setMinChange(e.target.value)}
        />
      </label>
      <p className="lf-muted">
        {desk.csvLabel
          ? `Calculated from imported CSV: ${desk.csvLabel}.`
          : barFeed === defaultBarFeed
            ? "Calculated from built-in local market data."
            : "Calculated from the configured bar feed."}
      </p>
      {loading ? (
        <p role="status" className="lf-muted">Loading market movers…</p>
      ) : (
        <>
          {data.failed > 0 && (
            <p role="alert" className="lf-error">
              Could not load {data.failed} {data.failed === 1 ? "symbol" : "symbols"}. Use Refresh to retry.
            </p>
          )}
          {!ranked.length ? (
            <p className="lf-muted">No symbols match these filters.</p>
          ) : (
            <table className="lf-table">
              <thead>
                <tr>
                  <th scope="col">Symbol</th>
                  <th scope="col">Last</th>
                  <th scope="col">Change</th>
                  <th scope="col">Volume</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((m, i) => {
                  const active = desk.symbol.symbol === m.symbol;
                  return (
                    <tr key={m.symbol} style={active ? { background: "var(--lena-active)" } : undefined}>
                      <td>
                        <button
                          type="button"
                          className="lf-link"
                          aria-label={`Open ${m.symbol}`}
                          aria-current={active ? "true" : undefined}
                          title={`${m.name} · ${m.exchange}`}
                          onClick={() => {
                            const original = watchlist.find((w) => w.symbol === m.symbol);
                            if (original) desk.pickSymbol(original);
                          }}
                        >
                          {i + 1}. {m.symbol}
                        </button>
                      </td>
                      <td>{fmtPrice(m.last)}</td>
                      <td className={m.changePct >= 0 ? "lf-up" : "lf-down"}>
                        {m.changePct >= 0 ? "+" : ""}
                        {m.changePct.toFixed(2)}%
                      </td>
                      <td
                        title={
                          m.relativeVolume != null
                            ? `${m.relativeVolume.toFixed(2)}× average volume of preceding bars`
                            : undefined
                        }
                      >
                        {m.volume != null ? fmtCompact(m.volume) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}
