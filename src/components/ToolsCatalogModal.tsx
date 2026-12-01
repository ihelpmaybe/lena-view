import { useMemo, useState } from "react";
import { catalogStats, TV_TOOLS_CATALOG } from "../data/tvToolsCatalog";
import type { DrawToolId } from "../data/tools";

type Props = {
  onClose: () => void;
  onPickTool: (id: DrawToolId) => void;
};

export function ToolsCatalogModal({ onClose, onPickTool }: Props) {
  const [q, setQ] = useState("");
  const stats = catalogStats();
  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    const filtered = TV_TOOLS_CATALOG.filter(
      (e) =>
        !s ||
        e.name.toLowerCase().includes(s) ||
        e.group.toLowerCase().includes(s),
    );
    const map = new Map<string, typeof filtered>();
    for (const e of filtered) {
      const list = map.get(e.group) ?? [];
      list.push(e);
      map.set(e.group, list);
    }
    return [...map.entries()];
  }, [q]);

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal ind-modal"
        role="dialog"
        aria-label="Drawing tools catalog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>
            Drawing tools · {stats.total} listed · {stats.wire} wired · {stats.map}{" "}
            mapped · {stats.stub} queued
          </span>
          <button type="button" className="hdr-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-search">
          <input
            autoFocus
            placeholder="Search tools"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="modal-body" style={{ padding: 8 }}>
          <p className="catalog-blurb">
            Names match the public TradingView drawings list. Lena View is MIT +
            Lightweight Charts — not their Charting Library. Click a{" "}
            <strong>wire</strong>/<strong>map</strong> row to arm the tool.
          </p>
          {groups.map(([group, items]) => (
            <div key={group}>
              <div className="menu-section">{group}</div>
              <div className="catalog-grid">
                {items.map((e) => (
                  <button
                    key={e.name}
                    type="button"
                    className={`catalog-card status-${e.status}`}
                    disabled={!e.tool || e.status === "stub"}
                    title={e.note || e.name}
                    onClick={() => {
                      if (!e.tool) return;
                      onPickTool(e.tool);
                      onClose();
                    }}
                  >
                    <span className="catalog-name">{e.name}</span>
                    <span className="catalog-status">{e.status}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
