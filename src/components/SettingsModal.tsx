import { useCallback, useEffect, useState } from "react";
import { safeStorageRead } from "../hooks/deskTypes";
import type { DeskState } from "../hooks/useDeskState";
import { useModalDialog } from "../hooks/useModalDialog";
import { previewAlertSound, resetAlertSoundElement } from "../lib/alertNotify";
import {
  alertSoundRestored,
  loadAlertSoundPrefs,
  setBundledAlertSound,
  setCustomAlertSound,
  type AlertSoundPrefs,
} from "../lib/alertSoundPrefs";
import { CHART_TIMEZONE_OPTIONS } from "../lib/deskPrefs";
import { OffscreenDrawingSetting } from "./OffscreenDrawingSetting";

type Props = { desk: DeskState };

const DEFAULT_SOUND_PREFS: AlertSoundPrefs = {
  mode: "bundled",
  customUrl: null,
  customName: null,
};

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const AUDIO_EXT_RE = /\.(wav|mp3|ogg|m4a|flac|aac|webm)$/i;

export function SettingsModal({ desk }: Props) {
  const close = useCallback(() => desk.setShowSettings(false), [desk.setShowSettings]);
  const { backdropProps, dialogProps } = useModalDialog(close);
  const [soundPrefs, setSoundPrefs] = useState<AlertSoundPrefs>(() =>
    safeStorageRead(() => loadAlertSoundPrefs(), DEFAULT_SOUND_PREFS),
  );
  const [soundError, setSoundError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void alertSoundRestored.then(() => {
      if (active) setSoundPrefs(loadAlertSoundPrefs());
    });
    const onError = () => setSoundError("Custom alert sound could not be saved for future sessions.");
    window.addEventListener("lena-alert-sound-error", onError);
    return () => {
      active = false;
      window.removeEventListener("lena-alert-sound-error", onError);
    };
  }, []);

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
          <div className="menu-item">
            <span>Symbol</span>
            <span>{desk.symbol.symbol}</span>
          </div>
          <div className="menu-item">
            <span>Status line</span>
            <span>OHLC + change</span>
          </div>
          <div className="menu-item">
            <span>Scales and lines</span>
            <span>
              {desk.logScale ? "Log" : "Linear"}
              {desk.autoScale ? " · Auto" : ""}
            </span>
          </div>
          <div className="menu-item">
            <span>Canvas background</span>
            <span>#000000</span>
          </div>
          <div className="menu-item">
            <span>Grid lines</span>
            <span>Vert + Horz</span>
          </div>
          <div className="menu-item">
            <span>Crosshair</span>
            <span>Normal</span>
          </div>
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
          <div className="menu-item">
            <span>Compare dual axis</span>
            <button
              type="button"
              className={`hdr-btn${desk.compareDualAxis ? " active" : ""}`}
              aria-pressed={desk.compareDualAxis}
              onClick={() => desk.setCompareDualAxis((v) => !v)}
            >
              {desk.compareDualAxis ? "On" : "Off"}
            </button>
          </div>
          <div className="menu-item" style={{ alignItems: "flex-start" }}>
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
                      if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
                        setSoundError("Audio file must be between 1 B and 5 MB.");
                        return;
                      }
                      if (!file.type.startsWith("audio/") && !AUDIO_EXT_RE.test(file.name)) {
                        setSoundError("Unsupported audio file.");
                        return;
                      }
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
          </div>
          <OffscreenDrawingSetting />
          <div className="menu-item">
            <span>Alerts</span>
            <span>Browser tab + local sound only (no cloud push)</span>
          </div>
          <div className="settings-legal">
            Lena View (MIT) · Chart engine:
            built-in canvas renderer.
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
