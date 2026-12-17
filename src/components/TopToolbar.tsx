import { useEffect, useRef } from "react";
import type { DeskState } from "../hooks/useDeskState";
import { downloadChartStagePng } from "../lib/chartSnapshot";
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

export function TopToolbar({ desk }: Props) {
  const intervalRef = useRef<HTMLDivElement | null>(null);
  const styleRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef<HTMLDivElement | null>(null);

  const {
    showIntervalMenu,
    showStyleMenu,
    showLayoutMenu,
    setShowIntervalMenu,
    setShowStyleMenu,
    setShowLayoutMenu,
  } = desk;

  useEffect(() => {
    if (!showIntervalMenu && !showStyleMenu && !showLayoutMenu) return;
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
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [
    showIntervalMenu,
    showStyleMenu,
    showLayoutMenu,
    setShowIntervalMenu,
    setShowStyleMenu,
    setShowLayoutMenu,
  ]);

  return (
    <div className="lena-topbar">
      <div className="tb-group">
        <button
          type="button"
          className="symbol-chip"
          onClick={() => desk.setShowSymbolSearch(true)}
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
            onClick={() => desk.setInterval(i.id)}
          >
            {i.label}
          </button>
        ))}
        <div className="tb-menu-wrap">
          <button
            type="button"
            className={`tb-btn${desk.showIntervalMenu ? " active" : ""}`}
            onClick={() => {
              desk.setShowStyleMenu(false);
              desk.setShowIntervalMenu((v) => !v);
            }}
            title="Interval"
          >
            ··· <span className="caret">▾</span>
          </button>
          {desk.showIntervalMenu && (
            <div className="menu interval-menu">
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
            type="button"
            className={`tb-btn${desk.showStyleMenu ? " active" : ""}`}
            onClick={() => {
              desk.setShowIntervalMenu(false);
              desk.setShowStyleMenu((v) => !v);
            }}
            title="Chart type"
          >
            <IconCandle />
            <span className="caret">▾</span>
          </button>
          {desk.showStyleMenu && (
            <div className="menu">
              {desk.chartStyles.map((s) => (
                <button
                  key={s.id}
                  type="button"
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
          className="tb-btn"
          title="Bar Replay"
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
          onClick={() => desk.undoDraw()}
        >
          <IconUndo />
        </button>
        <button
          type="button"
          className="tb-btn"
          disabled={!desk.canRedo}
          title="Redo (Ctrl+Y)"
          onClick={() => desk.redoDraw()}
        >
          <IconRedo />
        </button>
      </div>

      <div className="tb-group" ref={layoutRef}>
        <div className="tb-menu-wrap">
          <button
            type="button"
            className={`tb-btn${desk.showLayoutMenu || desk.chartLayout !== "single" ? " active" : ""}`}
            title="Chart layout"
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
            <div className="menu layout-menu">
              <button
                type="button"
                className={`menu-item${desk.chartLayout === "single" ? " active" : ""}`}
                onClick={() => desk.setChartLayout("single")}
              >
                Single chart
              </button>
              <button
                type="button"
                className={`menu-item${desk.chartLayout === "dual" ? " active" : ""}`}
                onClick={() => desk.setChartLayout("dual")}
              >
                Dual pane (same interval · crosshair sync)
              </button>
              <button
                type="button"
                className={`menu-item${desk.chartLayout === "quad" ? " active" : ""}`}
                onClick={() => desk.setChartLayout("quad")}
              >
                4-pane grid (2×2 · crosshair sync)
              </button>
              <p className="menu-hint" style={{ margin: "4px 12px 8px", fontSize: 11, opacity: 0.65 }}>
                Same interval on every pane — pick symbols per tile.
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          className="tb-btn"
          title="Export chart PNG"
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
          onClick={() => desk.setShowSettings(true)}
        >
          <IconSettings />
        </button>
        <button
          type="button"
          className={`tb-btn${desk.fullscreen ? " active" : ""}`}
          title="Fullscreen"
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

