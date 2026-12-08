import type { DeskState, RightTab } from "../hooks/useDeskState";
import {
  AlertsPanel,
  CalendarPanel,
  DetailsPanel,
  HotlistPanel,
  IdeasPanel,
  NewsPanel,
  ObjectTreePanel,
  WatchlistPanel,
} from "./panels";

const TABS: { id: RightTab; label: string }[] = [
  { id: "watchlist", label: "Watchlist" },
  { id: "details", label: "Details" },
  { id: "news", label: "News" },
  { id: "calendar", label: "Calendar" },
  { id: "alerts", label: "Alerts" },
  { id: "hotlist", label: "Hotlist" },
  { id: "ideas", label: "Ideas" },
  { id: "objecttree", label: "Object tree" },
];

type Props = { desk: DeskState };

export function RightSidebar({ desk }: Props) {
  if (!desk.rightOpen) {
    return (
      <aside className="right-rail collapsed" aria-label="Right panels minimized">
        <button
          type="button"
          className="right-expand"
          title="Expand panels"
          onClick={() => desk.setRightOpen(true)}
        >
          ‹
        </button>
        <div className="right-collapsed-stack">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`rail-btn${desk.rightTab === t.id ? " active" : ""}`}
              title={t.label}
              onClick={() => {
                desk.setRightOpen(true);
                desk.setRightTab(t.id);
              }}
            >
              {t.label[0]}
            </button>
          ))}
        </div>
      </aside>
    );
  }

  return (
    <aside className="right-rail" aria-label="Right panel">
      <div className="right-chrome">
        <div className="right-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`rtab${desk.rightTab === t.id ? " active" : ""}`}
              onClick={() => desk.setRightTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="right-minimize"
          title="Minimize panels"
          onClick={() => desk.setRightOpen(false)}
        >
          ›
        </button>
      </div>

      <div className="right-body">
        {desk.rightTab === "watchlist" && <WatchlistPanel desk={desk} />}
        {desk.rightTab === "details" && <DetailsPanel desk={desk} />}
        {desk.rightTab === "news" && <NewsPanel />}
        {desk.rightTab === "calendar" && <CalendarPanel />}
        {desk.rightTab === "alerts" && (
          <AlertsPanel
            symbol={desk.symbol.symbol}
            alerts={desk.alerts}
            alertLog={desk.alertLog}
            onClearLog={desk.wipeAlertLog}
          />
        )}
        {desk.rightTab === "hotlist" && <HotlistPanel desk={desk} />}
        {desk.rightTab === "ideas" && <IdeasPanel />}
        {desk.rightTab === "objecttree" && <ObjectTreePanel desk={desk} />}
      </div>
    </aside>
  );
}
