import { useOffscreenDrawPreference } from "../hooks/useOffscreenDrawPreference";
import { saveOffscreenDrawEnabled } from "../lib/offscreenDrawPrefs";

export function OffscreenDrawingSetting() {
  const { enabled, supported } = useOffscreenDrawPreference();
  return (
    <label className="menu-item" style={{ alignItems: "flex-start", gap: 12 }}>
      <span style={{ display: "grid", gap: 4 }}>
        <span>Offscreen canvas drawing layer (experimental)</span>
        <span style={{ fontSize: 11, opacity: 0.85 }}>
          {supported
            ? "Render drawings with OffscreenCanvas. Saved in this browser."
            : "OffscreenCanvas is unavailable in this browser. Drawings use SVG."}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label="Offscreen canvas drawing layer (experimental)"
        checked={enabled && supported}
        disabled={!supported}
        onChange={(e) => saveOffscreenDrawEnabled(e.target.checked)}
      />
    </label>
  );
}
