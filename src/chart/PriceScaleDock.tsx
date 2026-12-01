import { useEffect, useRef, useState } from "react";

type Props = {
  logScale: boolean;
  pctScale: boolean;
  invertScale: boolean;
  autoScale: boolean;
  onLogScale: (v: boolean) => void;
  onPctScale: (v: boolean) => void;
  onInvertScale: (v: boolean) => void;
  onAutoScale: (v: boolean) => void;
  onReset: () => void;
};

/** Bottom-right scale cog — Auto / Log / % / Invert live in this menu only. */
export function PriceScaleDock({
  logScale,
  pctScale,
  invertScale,
  autoScale,
  onLogScale,
  onPctScale,
  onInvertScale,
  onAutoScale,
  onReset,
}: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const activeBits = [
    autoScale ? "A" : null,
    logScale ? "L" : null,
    pctScale ? "%" : null,
    invertScale ? "↕" : null,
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
        <div className="scale-menu" role="menu">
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
