import type { DeskState } from "../hooks/useDeskState";

type Props = {
  desk: DeskState;
  onAbout: () => void;
};

export function StatusBar({ desk, onAbout }: Props) {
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
        onClick={() =>
          desk.setSession((s) => (s === "regular" ? "extended" : "regular"))
        }
      >
        {desk.session === "regular" ? "Regular session" : "Extended hours"}
      </button>
      <span>
        {desk.symbol.symbol} · {desk.interval} · {desk.chartStyle}
      </span>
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
      <span>UTC {new Date().toISOString().slice(11, 19)}</span>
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
