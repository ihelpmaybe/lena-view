import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { VolumeProfileMode } from "../lib/volumeProfile";

type Props = {
  logScale: boolean;
  pctScale: boolean;
  invertScale: boolean;
  autoScale: boolean;
  crosshair: boolean;
  lastPriceLine: boolean;
  sessionBreaks: boolean;
  sessionVolumeProfile: boolean;
  volumeProfileMode: VolumeProfileMode;
  onLogScale: (v: boolean) => void;
  onPctScale: (v: boolean) => void;
  onInvertScale: (v: boolean) => void;
  onAutoScale: (v: boolean) => void;
  onCrosshair: (v: boolean) => void;
  onLastPriceLine: (v: boolean) => void;
  onSessionBreaks: (v: boolean) => void;
  onSessionVolumeProfile: (v: boolean) => void;
  onVolumeProfileMode: (mode: VolumeProfileMode) => void;
  onExportProfileBins?: () => void;
  onReset: () => void;
};

const MENU_EDGE_PAD_PX = 8;
const MIN_MENU_HEIGHT_PX = 120;

/** Bottom-right scale cog — Auto / Log / % / Invert live in this menu only. */
export function PriceScaleDock({
  logScale,
  pctScale,
  invertScale,
  autoScale,
  crosshair,
  lastPriceLine,
  sessionBreaks,
  sessionVolumeProfile,
  volumeProfileMode,
  onLogScale,
  onPctScale,
  onInvertScale,
  onAutoScale,
  onCrosshair,
  onLastPriceLine,
  onSessionBreaks,
  onSessionVolumeProfile,
  onVolumeProfileMode,
  onExportProfileBins,
  onReset,
}: Props) {
  void sessionVolumeProfile;
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | undefined>(undefined);
  const ref = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) {
      setMenuStyle(undefined);
      return;
    }
    const updateBounds = () => {
      const dock = ref.current;
      if (!dock) return;
      const rect = dock.getBoundingClientRect();
      const chartRoot = dock.closest(".lena-chart, .chart-wrap");
      const rootRect = chartRoot?.getBoundingClientRect();
      const topLimit = Math.max(MENU_EDGE_PAD_PX, (rootRect?.top ?? 0) + MENU_EDGE_PAD_PX);
      const availHeight = Math.floor(rect.top - topLimit - MENU_EDGE_PAD_PX);
      const maxHeight = Math.max(MIN_MENU_HEIGHT_PX, availHeight);
      const availWidth = Math.floor(rect.right - Math.max(MENU_EDGE_PAD_PX, rootRect?.left ?? 0) - MENU_EDGE_PAD_PX);
      const next: CSSProperties = {
        maxHeight: `${maxHeight}px`,
        overflowY: "auto",
      };
      if (availWidth > 0 && availWidth < 260) {
        next.maxWidth = `${Math.max(160, availWidth)}px`;
      }
      setMenuStyle(next);
    };
    updateBounds();
    window.addEventListener("resize", updateBounds);
    return () => window.removeEventListener("resize", updateBounds);
  }, [open]);

  const activeBits = [
    autoScale ? "A" : null,
    logScale ? "L" : null,
    pctScale ? "%" : null,
    invertScale ? "↕" : null,
    volumeProfileMode !== "off" ? "VP" : null,
  ].filter(Boolean);

  return (
    <div className="scale-dock" ref={ref} aria-label="Price scale settings">
      <button
        type="button"
        className={`scale-gear${open ? " active" : ""}`}
        title={
          activeBits.length
            ? `Scale settings (${activeBits.join(" · ")})`
            : "Scale settings"
        }
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        ⚙
      </button>
      {open && (
        <div className="scale-menu" ref={menuRef} role="menu" style={menuStyle}>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={autoScale}
            className={`menu-item${autoScale ? " active" : ""}`}
            onClick={() => onAutoScale(!autoScale)}
          >
            <span className="menu-check">{autoScale ? "✓" : ""}</span>
            Auto scale
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={logScale}
            className={`menu-item${logScale ? " active" : ""}`}
            onClick={() => {
              onLogScale(!logScale);
              if (!logScale) onPctScale(false);
            }}
          >
            <span className="menu-check">{logScale ? "✓" : ""}</span>
            Log scale
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={pctScale}
            className={`menu-item${pctScale ? " active" : ""}`}
            onClick={() => {
              onPctScale(!pctScale);
              if (!pctScale) onLogScale(false);
            }}
          >
            <span className="menu-check">{pctScale ? "✓" : ""}</span>
            Percent scale
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={invertScale}
            className={`menu-item${invertScale ? " active" : ""}`}
            onClick={() => onInvertScale(!invertScale)}
          >
            <span className="menu-check">{invertScale ? "✓" : ""}</span>
            Invert scale
          </button>
          <p className="scale-dock-hint">
            Percent and Log stay mutually exclusive; Invert stacks with either.
          </p>
          <div className="ctx-sep" />
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={crosshair}
            className={`menu-item${crosshair ? " active" : ""}`}
            onClick={() => onCrosshair(!crosshair)}
          >
            <span className="menu-check">{crosshair ? "✓" : ""}</span>
            Crosshair
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={lastPriceLine}
            className={`menu-item${lastPriceLine ? " active" : ""}`}
            onClick={() => onLastPriceLine(!lastPriceLine)}
          >
            <span className="menu-check">{lastPriceLine ? "✓" : ""}</span>
            Last price line
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={sessionBreaks}
            className={`menu-item${sessionBreaks ? " active" : ""}`}
            onClick={() => onSessionBreaks(!sessionBreaks)}
          >
            <span className="menu-check">{sessionBreaks ? "✓" : ""}</span>
            Session breaks
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={volumeProfileMode === "session"}
            className={`menu-item${volumeProfileMode === "session" ? " active" : ""}`}
            onClick={() => {
              const next = volumeProfileMode === "session" ? "off" : "session";
              onVolumeProfileMode(next);
              onSessionVolumeProfile(next === "session");
            }}
          >
            <span className="menu-check">{volumeProfileMode === "session" ? "✓" : ""}</span>
            Session volume profile
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={volumeProfileMode === "visible"}
            className={`menu-item${volumeProfileMode === "visible" ? " active" : ""}`}
            title="Volume profile that updates as you pan and zoom"
            onClick={() => {
              const next = volumeProfileMode === "visible" ? "off" : "visible";
              onVolumeProfileMode(next);
            }}
          >
            <span className="menu-check">{volumeProfileMode === "visible" ? "✓" : ""}</span>
            Visible range volume profile
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={volumeProfileMode === "fixed"}
            className={`menu-item${volumeProfileMode === "fixed" ? " active" : ""}`}
            onClick={() => {
              const next = volumeProfileMode === "fixed" ? "off" : "fixed";
              onVolumeProfileMode(next);
            }}
          >
            <span className="menu-check">{volumeProfileMode === "fixed" ? "✓" : ""}</span>
            Fixed range volume profile
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={volumeProfileMode === "anchored"}
            className={`menu-item${volumeProfileMode === "anchored" ? " active" : ""}`}
            onClick={() => {
              const next = volumeProfileMode === "anchored" ? "off" : "anchored";
              onVolumeProfileMode(next);
            }}
          >
            <span className="menu-check">{volumeProfileMode === "anchored" ? "✓" : ""}</span>
            Anchored volume profile
          </button>
          {volumeProfileMode !== "off" && onExportProfileBins && (
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                onExportProfileBins();
                setOpen(false);
              }}
            >
              <span className="menu-check" />
              Export profile bins (JSON)
            </button>
          )}
          <div className="ctx-sep" />
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              onReset();
              setOpen(false);
            }}
          >
            <span className="menu-check" />
            Reset price scale
          </button>
        </div>
      )}
    </div>
  );
}
