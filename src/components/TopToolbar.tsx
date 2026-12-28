import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { DeskState } from "../hooks/useDeskState";
import { downloadChartStagePng } from "../lib/chartSnapshot";
import { NamedLayoutsMenu } from "./NamedLayoutsMenu";
import { CustomIntervalInput } from "./CustomIntervalInput";
import { customIntervalLabel } from "../lib/customInterval";
import {
  IconCamera,
  IconCandle,
  IconCompare,
  IconFullscreen,
  IconIndicators,
  IconLayout,
  IconRedo,
  IconReplay,
  IconSettings,
  IconStar,
  IconUndo,
} from "./Icons";

type Props = { desk: DeskState };

function fixedMenuStyle(btn: HTMLElement | null, menuWidth: number): CSSProperties | undefined {
  if (!btn || typeof window === "undefined") return undefined;
  const rect = btn.getBoundingClientRect();
  const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8);
  return {
    position: "fixed",
    top: Math.max(8, rect.bottom + 4),
    left: Math.max(8, Math.min(rect.left, maxLeft)),
    right: "auto",
  };
}

export function TopToolbar({ desk }: Props) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const intervalRef = useRef<HTMLDivElement | null>(null);
  const styleRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef<HTMLDivElement | null>(null);
  const intervalBtnRef = useRef<HTMLButtonElement | null>(null);
  const styleBtnRef = useRef<HTMLButtonElement | null>(null);
  const layoutBtnRef = useRef<HTMLButtonElement | null>(null);

  const [menuStyle, setMenuStyle] = useState<CSSProperties | undefined>(undefined);

  const {
    showIntervalMenu,
    showStyleMenu,
    showLayoutMenu,
    setShowIntervalMenu,
    setShowStyleMenu,
    setShowLayoutMenu,
  } = desk;

  useLayoutEffect(() => {
    if (showIntervalMenu) {
      setMenuStyle(fixedMenuStyle(intervalBtnRef.current, 240));
    } else if (showStyleMenu) {
      setMenuStyle(fixedMenuStyle(styleBtnRef.current, 220));
    } else if (showLayoutMenu) {
      setMenuStyle(fixedMenuStyle(layoutBtnRef.current, 260));
    } else {
      setMenuStyle(undefined);
    }
  }, [showIntervalMenu, showStyleMenu, showLayoutMenu]);

  useEffect(() => {
    if (!showIntervalMenu && !showStyleMenu && !showLayoutMenu) return;
    const closeAll = () => {
      setShowIntervalMenu(false);
      setShowStyleMenu(false);
      setShowLayoutMenu(false);
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (showIntervalMenu && !intervalRef.current?.contains(t)) {
        setShowIntervalMenu(false);
      }
      if (showStyleMenu && !styleRef.current?.contains(t)) {
        setShowStyleMenu(false);
      }
      if (showLayoutMenu && !layoutRef.current?.contains(t)) {
        setShowLayoutMenu(false);
      }
    };
    const bar = barRef.current;
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", closeAll);
    bar?.addEventListener("scroll", closeAll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", closeAll);
      bar?.removeEventListener("scroll", closeAll);
    };
  }, [
    showIntervalMenu,
    showStyleMenu,
    showLayoutMenu,
    setShowIntervalMenu,
    setShowStyleMenu,
    setShowLayoutMenu,
  ]);

  const replayActive =
    desk.replay.enabled || (desk.bottomOpen && desk.bottomTab === "replay");

  return (
    <div className="lena-topbar" ref={barRef}>
      <div className="tb-group">
        <button
          type="button"
          className="symbol-chip"
          onClick={() => desk.openSymbolSearch("main")}
          title="Change symbol"
        >
          {desk.symbol.symbol}
          <span className="ex">{desk.symbol.exchange}</span>
        </button>
        <button
          type="button"
          className={`tb-btn star-btn${desk.favorite ? " active" : ""}`}
          onClick={() => desk.setFavorite((v) => !v)}
          title="Add to watchlist"
          aria-label={desk.favorite ? "Remove symbol from favorites" : "Add symbol to favorites"}
          aria-pressed={desk.favorite}
        >
          <IconStar filled={desk.favorite} />
        </button>
      </div>

      <div className="tb-group" ref={intervalRef}>
        {desk.pinnedIntervals.map((i) => (
          <button
            key={i.id}
            type="button"
            className={`tb-btn${desk.interval === i.id ? " active" : ""}`}
            aria-pressed={desk.interval === i.id}
            onClick={() => desk.setInterval(i.id)}
          >
            {i.label}
          </button>
        ))}
        <div className="tb-menu-wrap">
          <button
            ref={intervalBtnRef}
            type="button"
            className={`tb-btn${desk.showIntervalMenu ? " active" : ""}`}
            aria-haspopup="menu"
            aria-expanded={desk.showIntervalMenu}
            aria-label="More intervals"
            onClick={() => {
              desk.setShowStyleMenu(false);
              desk.setShowLayoutMenu(false);
              desk.setShowIntervalMenu((v) => !v);
            }}
            title="Interval"
          >
            {desk.allIntervals.some((i) => i.id === desk.interval)
              ? "···"
              : customIntervalLabel(desk.interval)}{" "}
            <span className="caret">▾</span>
          </button>
          {desk.showIntervalMenu && (
            <div className="menu interval-menu" role="menu" style={menuStyle}>
              <CustomIntervalInput desk={desk} />
              <div className="menu-section">Ticks & seconds</div>
              {desk.allIntervals
                .filter((i) => i.id.endsWith("s"))
                .map((i) => (
                  <IntervalItem key={i.id} desk={desk} id={i.id} label={i.label} />
                ))}
              <div className="menu-section">Minutes</div>
              {desk.allIntervals
                .filter((i) => i.id.endsWith("m"))
                .map((i) => (
                  <IntervalItem key={i.id} desk={desk} id={i.id} label={i.label} />
                ))}
              <div className="menu-section">Hours</div>
              {desk.allIntervals
                .filter((i) => i.id.endsWith("H") || i.id.endsWith("h"))
                .map((i) => (
                  <IntervalItem key={i.id} desk={desk} id={i.id} label={i.label} />
                ))}
              <div className="menu-section">Days</div>
              {desk.allIntervals
                .filter((i) => ["1D", "1W", "1M", "3M", "6M", "12M"].includes(i.id))
                .map((i) => (
                  <IntervalItem key={i.id} desk={desk} id={i.id} label={i.label} />
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="tb-group" ref={styleRef}>
        <div className="tb-menu-wrap">
          <button
            ref={styleBtnRef}
            type="button"
            className={`tb-btn${desk.showStyleMenu ? " active" : ""}`}
            aria-haspopup="menu"
            aria-expanded={desk.showStyleMenu}
            aria-label="Chart type"
            onClick={() => {
              desk.setShowIntervalMenu(false);
              desk.setShowLayoutMenu(false);
              desk.setShowStyleMenu((v) => !v);
            }}
            title="Chart type"
          >
            <IconCandle />
            <span className="caret">▾</span>
          </button>
          {desk.showStyleMenu && (
            <div className="menu" role="menu" style={menuStyle}>
              {desk.chartStyles.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="menuitem"
                  className={`menu-item${desk.chartStyle === s.id ? " active" : ""}`}
                  onClick={() => {
                    desk.setChartStyle(s.id);
                    desk.setShowStyleMenu(false);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          className={`tb-btn${desk.showIndicatorMenu ? " active" : ""}`}
          onClick={() => desk.setShowIndicatorMenu(true)}
          title="Indicators, metrics, and strategies"
        >
          <IconIndicators />
          Indicators
        </button>

        <button
          type="button"
          className={`tb-btn${desk.compare.length || desk.showComparePicker ? " active" : ""}`}
          title="Compare or add symbol"
          aria-label="Compare or add symbol"
          onClick={() => desk.setShowComparePicker(true)}
        >
          <IconCompare />
        </button>
      </div>

      <div className="tb-group grow" />

      <div className="tb-group">
        <button
          type="button"
          className={`tb-btn${desk.mtfOverlay ? " active" : ""}`}
          aria-pressed={desk.mtfOverlay}
          title="Multi-timeframe overlay (higher TF aggregate)"
          onClick={() => desk.setMtfOverlay((v) => !v)}
        >
          MTF
        </button>
        <button
          type="button"
          className={`tb-btn${desk.showGoToDate ? " active" : ""}`}
          title="Go to date / bar"
          onClick={() => desk.setShowGoToDate(true)}
        >
          Go to…
        </button>
        <button
          type="button"
          className={`tb-btn${replayActive ? " active" : ""}`}
          title="Bar Replay"
          aria-label="Bar Replay"
          aria-pressed={replayActive}
          onClick={() => {
            desk.setBottomOpen(true);
            desk.setBottomTab("replay");
          }}
        >
          <IconReplay />
        </button>
        <button
          type="button"
          className="tb-btn"
          disabled={!desk.canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo drawing"
          onClick={() => desk.undoDraw()}
        >
          <IconUndo />
        </button>
        <button
          type="button"
          className="tb-btn"
          disabled={!desk.canRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo drawing"
          onClick={() => desk.redoDraw()}
        >
          <IconRedo />
        </button>
      </div>

      <div className="tb-group" ref={layoutRef}>
        <div className="tb-menu-wrap">
          <button
            ref={layoutBtnRef}
            type="button"
            className={`tb-btn${desk.showLayoutMenu || desk.chartLayout !== "single" ? " active" : ""}`}
            title="Chart layout"
            aria-label="Chart layout"
            aria-haspopup="menu"
            aria-expanded={desk.showLayoutMenu}
            onClick={() => {
              desk.setShowIntervalMenu(false);
              desk.setShowStyleMenu(false);
              desk.setShowLayoutMenu((v) => !v);
            }}
          >
            <IconLayout />
            <span className="caret">▾</span>
          </button>
          {desk.showLayoutMenu && (
            <div className="menu layout-menu" role="menu" style={menuStyle}>
              <button
                type="button"
                role="menuitem"
                className={`menu-item${desk.chartLayout === "single" ? " active" : ""}`}
                onClick={() => desk.setChartLayout("single")}
              >
                Single chart
              </button>
              <button
                type="button"
                role="menuitem"
                className={`menu-item${desk.chartLayout === "dual" ? " active" : ""}`}
                onClick={() => desk.setChartLayout("dual")}
              >
                Dual pane (same interval · crosshair sync)
              </button>
              <button
                type="button"
                role="menuitem"
                className={`menu-item${desk.chartLayout === "quad" ? " active" : ""}`}
                onClick={() => desk.setChartLayout("quad")}
              >
                4-pane grid (2×2 · crosshair sync)
              </button>
              <p className="menu-hint" style={{ margin: "4px 12px 8px", fontSize: 11, opacity: 0.65 }}>
                Same interval on every pane — pick symbols per tile.
              </p>
              <NamedLayoutsMenu desk={desk} />
            </div>
          )}
        </div>
        <button
          type="button"
          className="tb-btn"
          title="Export chart PNG"
          aria-label="Export chart PNG"
          onClick={() => {
            const stage = document.querySelector<HTMLElement>("[data-lena-stage]");
            const name = `${desk.symbol.symbol}-${desk.interval}.png`.replace(/[^\w.-]+/g, "_");
            void downloadChartStagePng(stage, name).catch(() => undefined);
          }}
        >
          <IconCamera />
        </button>
        <button
          type="button"
          className={`tb-btn${desk.showSettings ? " active" : ""}`}
          title="Settings"
          aria-label="Chart settings"
          onClick={() => desk.setShowSettings(true)}
        >
          <IconSettings />
        </button>
        <button
          type="button"
          className={`tb-btn${desk.fullscreen ? " active" : ""}`}
          title="Fullscreen"
          aria-label="Toggle fullscreen"
          aria-pressed={desk.fullscreen}
          onClick={() => desk.setFullscreen((v) => !v)}
        >
          <IconFullscreen />
        </button>
      </div>
    </div>
  );
}

function IntervalItem({
  desk,
  id,
  label,
}: {
  desk: DeskState;
  id: DeskState["interval"];
  label: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`menu-item${desk.interval === id ? " active" : ""}`}
      onClick={() => {
        desk.setInterval(id);
        desk.setShowIntervalMenu(false);
      }}
    >
      <span>{label}</span>
      <span className="hint">{id}</span>
    </button>
  );
}
