import { useMemo, useState } from "react";
import { catalogStats, LENA_TOOLS_CATALOG } from "../data/toolsCatalog";
import type { DrawToolId } from "../data/tools";
import { useModalDialog } from "../hooks/useModalDialog";

type Props = {
  onClose: () => void;
  onPickTool: (id: DrawToolId) => void;
};

export function ToolsCatalogModal({ onClose, onPickTool }: Props) {
  const { backdropProps, dialogProps } = useModalDialog(onClose);
  const [q, setQ] = useState("");
  const stats = useMemo(() => catalogStats(), []);
  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    const filtered = LENA_TOOLS_CATALOG.filter(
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
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal ind-modal"
        aria-label="Drawing tools catalog"
        {...dialogProps}
      >
        <div className="modal-head">
          <span>
            Drawing tools · {stats.total} listed · {stats.wire} wired · {stats.map}{" "}
            mapped · {stats.stub} queued
          </span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-search">
          <input
            autoFocus
            placeholder="Search tools"
            aria-label="Search drawing tools"
            maxLength={64}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              const firstWired = groups
                .flatMap(([, items]) => items)
                .find((item) => item.tool && item.status !== "stub");
              if (firstWired?.tool) {
                e.preventDefault();
                onPickTool(firstWired.tool);
                onClose();
              }
            }}
          />
        </div>
        <div className="modal-body" style={{ padding: 8 }}>
          <p className="catalog-blurb">
            Common drawing tools for local charts. Lena View is MIT + Apache-2.0
            Lightweight Charts. Click a <strong>wire</strong>/<strong>map</strong>{" "}
            row to arm the tool.
          </p>
          {!groups.length && <div className="tree-empty">No tools match “{q.trim()}”.</div>}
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
