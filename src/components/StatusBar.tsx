import type { DeskState } from "../hooks/useDeskState";
import { useBarCloseCountdown } from "../hooks/useBarCloseCountdown";
import { CHART_TIMEZONE_OPTIONS } from "../lib/deskPrefs";

type Props = {
  desk: DeskState;
  onAbout: () => void;
};

export function StatusBar({ desk, onAbout }: Props) {
  const barClose = useBarCloseCountdown(desk.interval);
  const tzLabel =
    CHART_TIMEZONE_OPTIONS.find((o) => o.id === desk.chartTimeZone)?.label ?? desk.chartTimeZone;

  return (
    <footer className="status-bar">
      <button
        type="button"
        className="status-pill clickable"
        onClick={() => desk.setLive((v) => !v)}
        title="Toggle live updates"
      >
        <span className={`dot-live${desk.live ? "" : " off"}`} />
        {desk.live ? "Live" : "Paused"}
      </button>
      <button
        type="button"
        className="status-pill clickable"
        title="Toggle RTH / ETH session color backdrop"
        onClick={() =>
          desk.setSession((s) => (s === "regular" ? "extended" : "regular"))
        }
      >
        {desk.session === "regular" ? "RTH · Regular" : "ETH · Extended"}
      </button>
      <span>
        {desk.symbol.symbol} · {desk.interval} · {desk.chartStyle}
      </span>
      <button
        type="button"
        className="status-pill clickable"
        title="Time until current bar closes"
        onClick={() => desk.setShowSettings(true)}
      >
        Bar {barClose}
      </button>
      <span>
        {desk.tool}
        {desk.drawCount ? ` · ${desk.drawCount} drawings` : ""}
      </span>
      <span>
        Magnet {desk.magnet}
        {desk.logScale ? " · Log" : ""}
        {desk.pctScale ? " · %" : ""}
        {desk.lockDrawings ? " · Locked" : ""}
      </span>
      <span className="spacer" />
      <button
        type="button"
        className="status-pill clickable disclaimer"
        onClick={onAbout}
        title="About Lena View"
      >
        Lena View · not affiliated with TradingView
      </button>
      <span>
        {tzLabel} {new Date().toLocaleTimeString()}
      </span>
      <button
        type="button"
        className="hdr-btn"
        style={{ height: 20, fontSize: 11 }}
        title={desk.rightOpen ? "Minimize panels" : "Expand panels"}
        onClick={() => desk.setRightOpen((v) => !v)}
      >
        {desk.rightOpen ? "Hide panels" : "Panels"}
      </button>
    </footer>
  );
}
