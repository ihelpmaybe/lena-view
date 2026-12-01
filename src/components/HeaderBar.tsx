import { useEffect, useRef, useState } from "react";
import { IconSearch } from "./Icons";
import { TvLogoMark } from "./ToolIcons";

type Props = {
  layoutName: string;
  onSearch: () => void;
  onAbout: () => void;
};

export function HeaderBar({ layoutName, onSearch, onAbout }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <header className="tv-header">
      <div className="tv-logo-wrap" ref={rootRef}>
        <button
          type="button"
          className={`tv-logo${open ? " open" : ""}`}
          title="Lena View menu"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <TvLogoMark size={26} />
          <span>Lena View</span>
          <span className="tv-logo-caret">▾</span>
        </button>
        {open && (
          <div className="tv-logo-menu" role="menu">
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

      <div className="tv-header-actions">
        <button type="button" className="hdr-btn ghost" title={layoutName}>
          {layoutName}
        </button>
        <span className="hdr-local" title="Local frontend — no account">
          Local
        </span>
      </div>
    </header>
  );
}
