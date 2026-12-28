import { useState, type FormEvent } from "react";
import { loadScalePrefs, saveScalePrefs } from "../chart/scalePrefs";
import { CHART_STYLES, WATCHLIST, type ChartStyleId, type IntervalId } from "../data/markets";
import type { DeskState } from "../hooks/useDeskState";
import { activeIndicatorFromName } from "../lib/indicatorPresets";
import {
  MAX_NAMED_LAYOUTS,
  listNamedLayouts,
  removeNamedLayout,
  saveNamedLayout,
  type NamedLayoutSnapshot,
} from "../lib/namedLayouts";
import "../styles/lena-local-features.css";

export function NamedLayoutsMenu({ desk }: { desk: DeskState }) {
  const [layouts, setLayouts] = useState(listNamedLayouts);
  const [name, setName] = useState(() =>
    listNamedLayouts().some((l) => l.name === desk.layoutName) ? desk.layoutName : "",
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const save = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    const label = name.trim();
    if (!label) {
      setError("Enter a layout name.");
      return;
    }
    const current = listNamedLayouts();
    const existing = current.find((l) => l.name.toLowerCase() === label.toLowerCase());
    if (!existing && current.length >= MAX_NAMED_LAYOUTS) {
      setError(`You can save up to ${MAX_NAMED_LAYOUTS} layouts. Delete one to save another.`);
      return;
    }
    try {
      const saved = saveNamedLayout({
        id: existing?.id,
        name: label,
        layoutName: label,
        chartLayout: desk.chartLayout,
        symbol: desk.symbol.symbol,
        interval: desk.interval,
        chartStyle: desk.chartStyle,
        compare: [...desk.compare],
        indicators: desk.indicators.map((ind) => ({
          name: ind.name,
          pane: ind.pane,
          period: ind.period,
          period2: ind.period2,
          signalPeriod: ind.signalPeriod,
          stdDev: ind.stdDev,
          visible: ind.visible,
          source: ind.source,
        })),
        panes: [desk.pane2Symbol.symbol, desk.pane3Symbol.symbol, desk.pane4Symbol.symbol],
        scales: {
          logScale: desk.logScale,
          autoScale: desk.autoScale,
          pctScale: desk.pctScale,
          invertScale: desk.invertScale,
        },
        mtfOverlay: desk.mtfOverlay,
      });
      desk.setLayoutName(saved.name);
      setLayouts(listNamedLayouts());
      setMessage(`Saved "${saved.name}".`);
    } catch {
      setError("Could not save the layout to local storage.");
    }
  };

  const load = (layout: NamedLayoutSnapshot) => {
    setError("");
    setMessage("");
    const findSymbol = (s: string) =>
      desk.watchlist.find((w) => w.symbol === s) ?? WATCHLIST.find((w) => w.symbol === s);
    const main = findSymbol(layout.symbol);
    const panes = layout.panes?.map(findSymbol);
    if (!main || (panes && panes.some((p) => !p))) {
      setError(`Cannot load "${layout.name}": a saved symbol is unavailable in this feed.`);
      return;
    }
    if (
      !/^[1-9]\d*[smhHdDwWM]$/.test(layout.interval) ||
      !Number.isSafeInteger(Number.parseInt(layout.interval, 10)) ||
      !CHART_STYLES.some((s) => s.id === layout.chartStyle)
    ) {
      setError(`Cannot load "${layout.name}": unsupported interval or chart style.`);
      return;
    }

    // A symbol switch restores that symbol's chart preferences; seed them with the saved scales.
    if (layout.scales && main.symbol !== desk.symbol.symbol) {
      try {
        const prefs = loadScalePrefs(main.symbol);
        saveScalePrefs(main.symbol, { ...prefs, ...layout.scales });
      } catch {
        /* Local storage may be unavailable; apply the layout in memory. */
      }
    }
    desk.restoreChartLayout(layout.chartLayout);
    desk.setSymbol(main);
    if (panes) {
      desk.setPane2Symbol(panes[0]!);
      desk.setPane3Symbol(panes[1]!);
      desk.setPane4Symbol(panes[2]!);
    }
    desk.setInterval(layout.interval as IntervalId);
    desk.setChartStyle(layout.chartStyle as ChartStyleId);
    desk.restoreCompare(layout.compare, main.symbol);
    desk.setIndicators(
      layout.indicators.map((ind) => ({
        ...activeIndicatorFromName(ind.name),
        ...ind,
        visible: ind.visible !== false,
      })),
    );
    if (layout.scales) {
      const s = layout.scales;
      if (s.logScale !== undefined) desk.setLogScale(s.logScale);
      if (s.autoScale !== undefined) desk.setAutoScale(s.autoScale);
      if (s.pctScale !== undefined) desk.setPctScale(s.pctScale);
      if (s.invertScale !== undefined) desk.setInvertScale(s.invertScale);
    }
    if (layout.mtfOverlay !== undefined) desk.setMtfOverlay(layout.mtfOverlay);
    desk.setLayoutName(layout.name);
  };

  const remove = (layout: NamedLayoutSnapshot) => {
    setError("");
    setMessage("");
    if (!removeNamedLayout(layout.id)) {
      setError("Could not delete the layout from local storage.");
      return;
    }
    setLayouts(listNamedLayouts());
    setMessage(`Deleted "${layout.name}".`);
  };

  return (
    <div className="lf-section lf-menu">
      <h3>Saved layouts</h3>
      <form className="lf-form" aria-label="Save named layout" onSubmit={save}>
        <div className="lf-row">
          <input
            aria-label="Layout name"
            placeholder="Layout name"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="lf-btn primary">Save layout</button>
        </div>
        <p className="lf-muted">Saved in this browser. Using an existing name updates that layout.</p>
      </form>
      {error && <p role="alert" className="lf-error">{error}</p>}
      {message && <p role="status" className="lf-muted">{message}</p>}
      {!layouts.length && <p className="lf-muted">No saved layouts yet.</p>}
      <ul className="lf-list">
        {layouts.map((layout) => (
          <li className="lf-card" key={layout.id}>
            <strong>{layout.name}</strong>
            <span className="lf-muted">
              {layout.symbol} · {layout.interval} · {layout.chartLayout}
            </span>
            <div className="lf-row">
              <button
                type="button"
                className="lf-btn primary"
                aria-label={`Load layout ${layout.name}`}
                onClick={() => load(layout)}
              >
                Load
              </button>
              <button
                type="button"
                className="lf-btn"
                aria-label={`Delete layout ${layout.name}`}
                onClick={() => remove(layout)}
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
