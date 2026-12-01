import type { DeskState } from "../hooks/useDeskState";

type Props = { desk: DeskState };

export function SettingsModal({ desk }: Props) {
  return (
    <div className="backdrop" onClick={() => desk.setShowSettings(false)}>
      <div
        className="modal"
        style={{ width: 520 }}
        role="dialog"
        aria-label="Chart settings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span>Chart settings</span>
          <button type="button" className="hdr-btn" onClick={() => desk.setShowSettings(false)}>
            ✕
          </button>
        </div>
        <div className="modal-body" style={{ padding: 16, display: "grid", gap: 12 }}>
          <label className="menu-item">
            <span>Symbol</span>
            <span>{desk.symbol.symbol}</span>
          </label>
          <label className="menu-item">
            <span>Status line</span>
            <span>OHLC + change</span>
          </label>
          <label className="menu-item">
            <span>Scales and lines</span>
            <span>
              {desk.logScale ? "Log" : "Linear"}
              {desk.autoScale ? " · Auto" : ""}
            </span>
          </label>
          <label className="menu-item">
            <span>Canvas background</span>
            <span>#000000</span>
          </label>
          <label className="menu-item">
            <span>Grid lines</span>
            <span>Vert + Horz</span>
          </label>
          <label className="menu-item">
            <span>Crosshair</span>
            <span>Normal</span>
          </label>
          <label className="menu-item">
            <span>Timezone</span>
            <span>UTC</span>
          </label>
          <div className="settings-legal">
            Lena View (MIT) · not affiliated with TradingView, Inc. Chart engine:
            TradingView Lightweight Charts™ (Apache-2.0).
          </div>
          <button
            type="button"
            className="hdr-btn primary"
            onClick={() => desk.setShowSettings(false)}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
