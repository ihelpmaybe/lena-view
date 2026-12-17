import { useCallback, useState } from "react";
import { safeStorageRead } from "../hooks/deskTypes";
import type { DeskState } from "../hooks/useDeskState";
import { useModalDialog } from "../hooks/useModalDialog";
import { previewAlertSound, resetAlertSoundElement } from "../lib/alertNotify";
import {
  loadAlertSoundPrefs,
  setBundledAlertSound,
  setCustomAlertSound,
  type AlertSoundPrefs,
} from "../lib/alertSoundPrefs";
import { CHART_TIMEZONE_OPTIONS } from "../lib/deskPrefs";

type Props = { desk: DeskState };

const DEFAULT_SOUND_PREFS: AlertSoundPrefs = {
  mode: "bundled",
  customUrl: null,
  customName: null,
};

export function SettingsModal({ desk }: Props) {
  const close = useCallback(() => desk.setShowSettings(false), [desk.setShowSettings]);
  const { backdropProps, dialogProps } = useModalDialog(close);
  const [soundPrefs, setSoundPrefs] = useState<AlertSoundPrefs>(() =>
    safeStorageRead(() => loadAlertSoundPrefs(), DEFAULT_SOUND_PREFS),
  );
  const [soundError, setSoundError] = useState<string | null>(null);

  return (
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal"
        style={{ width: 520 }}
        aria-label="Chart settings"
        {...dialogProps}
      >
        <div className="modal-head">
          <span>Chart settings</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={close}>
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
            <select
              className="settings-select"
              value={desk.chartTimeZone}
              onChange={(e) => desk.setChartTimeZone(e.target.value as DeskState["chartTimeZone"])}
              aria-label="Chart timezone"
            >
              {CHART_TIMEZONE_OPTIONS.map((o, idx) => (
                <option key={`${o.id}-${idx}`} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="menu-item">
            <span>Compare dual axis</span>
            <button
              type="button"
              className={`hdr-btn${desk.compareDualAxis ? " active" : ""}`}
              onClick={() => desk.setCompareDualAxis((v) => !v)}
            >
              {desk.compareDualAxis ? "On" : "Off"}
            </button>
          </label>
          <label className="menu-item" style={{ alignItems: "flex-start" }}>
            <span>Alert sound</span>
            <span style={{ display: "grid", gap: 8, justifyItems: "end" }}>
              <span style={{ fontSize: 11, opacity: 0.85 }}>
                {soundPrefs.mode === "custom" && soundPrefs.customName
                  ? soundPrefs.customName
                  : "Bundled /sounds/alert.wav"}
              </span>
              {soundError && (
                <span role="alert" style={{ fontSize: 11, color: "var(--lena-dn, #ef5350)" }}>
                  {soundError}
                </span>
              )}
              <span style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="hdr-btn"
                  onClick={() => {
                    const next = safeStorageRead(() => setBundledAlertSound(), DEFAULT_SOUND_PREFS);
                    resetAlertSoundElement();
                    setSoundPrefs(next);
                    setSoundError(null);
                  }}
                >
                  Use bundled
                </button>
                <label className="hdr-btn" style={{ cursor: "pointer", margin: 0 }}>
                  Pick local file
                  <input
                    type="file"
                    accept="audio/*"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      const next = safeStorageRead(() => setCustomAlertSound(file), null);
                      if (!next) {
                        setSoundError("Unsupported audio file.");
                        return;
                      }
                      resetAlertSoundElement();
                      setSoundPrefs(next);
                      setSoundError(null);
                    }}
                  />
                </label>
                <button type="button" className="hdr-btn" onClick={() => previewAlertSound()}>
                  Preview
                </button>
              </span>
            </span>
          </label>
          <label className="menu-item">
            <span>Alerts</span>
            <span>Browser tab + local sound only (no cloud push)</span>
          </label>
          <div className="settings-legal">
            Lena View (MIT) · not affiliated with TradingView, Inc. Chart engine:
            TradingView Lightweight Charts™ (Apache-2.0).
          </div>
          <button
            type="button"
            className="hdr-btn"
            onClick={() => {
              close();
              desk.setShowHotkeyHelp(true);
            }}
          >
            Keyboard shortcuts (?)
          </button>
          <button type="button" className="hdr-btn primary" onClick={close}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
