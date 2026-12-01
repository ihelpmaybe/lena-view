import { useEffect, useRef } from "react";
import type { DeskState } from "../hooks/useDeskState";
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

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (desk.showIntervalMenu && !intervalRef.current?.contains(t)) {
        desk.setShowIntervalMenu(false);
      }
      if (desk.showStyleMenu && !styleRef.current?.contains(t)) {
        desk.setShowStyleMenu(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [desk]);

  return (
    <div className="tv-topbar">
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
          className={`tb-btn${desk.compare.length ? " active" : ""}`}
          title="Compare or Add Symbol"
          onClick={() => {
            const next = desk.compare.includes("ETHUSD")
              ? desk.compare.filter((x) => x !== "ETHUSD")
              : [...desk.compare, "ETHUSD"];
            desk.setCompare(next);
          }}
        >
          <IconCompare />
        </button>
      </div>

      <div className="tb-group grow" />

      <div className="tb-group">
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

      <div className="tb-group">
        <button type="button" className="tb-btn" title="Manage layouts">
          <IconLayout />
          <span className="caret">▾</span>
        </button>
        <button type="button" className="tb-btn" title="Take a snapshot">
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

