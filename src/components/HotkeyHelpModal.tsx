import { useModalDialog } from "../hooks/useModalDialog";
import { DESK_HOTKEYS } from "../lib/hotkeyCatalog";

type Props = { onClose: () => void };

export function HotkeyHelpModal({ onClose }: Props) {
  const { backdropProps, dialogProps } = useModalDialog(onClose);

  return (
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal"
        style={{ width: 440 }}
        aria-labelledby="hotkey-modal-title"
        {...dialogProps}
      >
        <div className="modal-head">
          <span id="hotkey-modal-title">Keyboard shortcuts</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body hotkey-sheet">
          {!DESK_HOTKEYS.length && (
            <div className="tree-empty">No keyboard shortcuts configured.</div>
          )}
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
