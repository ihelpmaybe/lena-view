import { useEffect, useRef, useState } from "react";
import { IconSearch } from "./Icons";
import { LenaLogoMark } from "./ToolIcons";

type Props = {
  layoutName: string;
  onSearch: () => void;
  onAbout: () => void;
  onLayoutClick?: () => void;
};

export function HeaderBar({ layoutName, onSearch, onAbout, onLayoutClick }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <header className="lena-header">
      <div className="lena-logo-wrap" ref={rootRef}>
        <button
          type="button"
          className={`lena-logo${open ? " open" : ""}`}
          title="Lena View menu"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <LenaLogoMark size={26} />
          <span>Lena View</span>
          <span className="lena-logo-caret">▾</span>
        </button>
        {open && (
          <div className="lena-logo-menu" role="menu">
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => setOpen(false)}
            >
              Chart
            </button>
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                setOpen(false);
                onAbout();
              }}
            >
              About
            </button>
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                setOpen(false);
                onSearch();
              }}
            >
              <IconSearch />
              <span>Symbol</span>
              <kbd className="menu-kbd">Ctrl K</kbd>
            </button>
          </div>
        )}
      </div>

      <div className="lena-header-actions">
        <button
          type="button"
          className="hdr-btn ghost"
          title={`Layout: ${layoutName}`}
          aria-label={`Chart layout: ${layoutName}`}
          onClick={onLayoutClick}
        >
          {layoutName}
        </button>
        <span className="hdr-local" title="Local frontend — no account">
          Local
        </span>
      </div>
    </header>
  );
}
