import type { BottomTab, DeskState } from "../hooks/useDeskState";

/** Local-only panels — no brokers, no accounts, no order routing. */
const TABS: { id: BottomTab; label: string }[] = [
  { id: "notes", label: "Notes" },
  { id: "replay", label: "Bar Replay" },
  { id: "data", label: "Series info" },
];

type Props = { desk: DeskState };

export function BottomDock({ desk }: Props) {
  return (
    <div
      className={`bottom-dock${desk.bottomOpen ? "" : " collapsed"}`}
      style={desk.bottomOpen ? { height: desk.bottomHeight } : undefined}
    >
      <div className="bottom-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`btab${desk.bottomTab === t.id && desk.bottomOpen ? " active" : ""}`}
            onClick={() => {
              if (desk.bottomTab === t.id && desk.bottomOpen) {
                desk.setBottomOpen(false);
              } else {
                desk.setBottomOpen(true);
                desk.setBottomTab(t.id);
              }
            }}
          >
            {t.label}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="btab"
          title="Resize"
          onClick={() =>
            desk.setBottomHeight((h) => (h < 220 ? 260 : h > 260 ? 168 : 220))
          }
        >
          ⇅
        </button>
        <button
          type="button"
          className="btab"
          onClick={() => desk.setBottomOpen((v) => !v)}
        >
          {desk.bottomOpen ? "▾" : "▴"}
        </button>
      </div>

      {desk.bottomOpen && (
        <div className="bottom-body">
          {desk.bottomTab === "notes" && (
            <div
              className="pine-editor"
              contentEditable
              suppressContentEditableWarning
            >
              Local scratch notes for this layout. Nothing syncs to a cloud.
            </div>
          )}

          {desk.bottomTab === "replay" && (
            <div className="trade-grid">
              <div className="trade-card">
                <h4>Bar Replay (local)</h4>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="hdr-btn">
                    ⏮
                  </button>
                  <button type="button" className="hdr-btn primary">
                    ▶ Play
                  </button>
                  <button type="button" className="hdr-btn">
                    ⏸
                  </button>
                  <button type="button" className="hdr-btn">
                    ⏭
                  </button>
                </div>
                <div className="field">
                  <label>Speed</label>
                  <select defaultValue="1x">
                    <option>0.5x</option>
                    <option>1x</option>
                    <option>2x</option>
                    <option>5x</option>
                    <option>10x</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {desk.bottomTab === "data" && (
            <div className="trade-card">
              <h4>
                {desk.symbol.symbol} · {desk.interval}
              </h4>
              <div className="detail-grid">
                <div className="detail-cell">
                  <label>Open</label>
                  <div>{fmt(desk.ohlc.o)}</div>
                </div>
                <div className="detail-cell">
                  <label>High</label>
                  <div>{fmt(desk.ohlc.h)}</div>
                </div>
                <div className="detail-cell">
                  <label>Low</label>
                  <div>{fmt(desk.ohlc.l)}</div>
                </div>
                <div className="detail-cell">
                  <label>Close</label>
                  <div>{fmt(desk.ohlc.c)}</div>
                </div>
              </div>
              <p style={{ color: "var(--tv-muted)", fontSize: 12, margin: "8px 0 0" }}>
                Synthetic demo series by default. Wire your own feed later — still
                front-end only.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function fmt(n: number) {
  if (!n) return "—";
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(4);
  return n.toPrecision(4);
}
