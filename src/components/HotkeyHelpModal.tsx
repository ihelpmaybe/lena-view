import { useEffect } from "react";
import { DESK_HOTKEYS } from "../lib/hotkeyCatalog";

type Props = { onClose: () => void };

export function HotkeyHelpModal({ onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal"
        style={{ width: 440 }}
        role="dialog"
        aria-label="Keyboard shortcuts"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>Keyboard shortcuts</span>
          <button type="button" className="hdr-btn" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body hotkey-sheet">
          {DESK_HOTKEYS.map((row) => (
            <div key={row.keys} className="hotkey-row">
              <kbd>{row.keys}</kbd>
              <span>{row.action}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}