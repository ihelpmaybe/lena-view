export type ContextMenuItem =
  | { type: "item"; label: string; shortcut?: string; danger?: boolean; action: () => void }
  | { type: "sep" };

type Props = {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
};

export function ContextMenu({ x, y, items, onClose }: Props) {
  return (
    <>
      <div className="ctx-backdrop" onClick={onClose} onContextMenu={(e) => e.preventDefault()} />
      <div
        className="ctx-menu"
        style={{ left: x, top: y }}
        role="menu"
        onContextMenu={(e) => e.preventDefault()}
      >
        {items.map((it, i) =>
          it.type === "sep" ? (
            <div key={`s${i}`} className="ctx-sep" />
          ) : (
            <button
              key={it.label + i}
              type="button"
              className={`ctx-item${it.danger ? " danger" : ""}`}
              onClick={() => {
                it.action();
                onClose();
              }}
            >
              <span>{it.label}</span>
              {it.shortcut && <span className="hint">{it.shortcut}</span>}
            </button>
          ),
        )}
      </div>
    </>
  );
}
