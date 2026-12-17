import { NEWS } from "../../data/markets";
import { PeerCard } from "../PeerCard";

/** Honest local stub — demo headlines, not a live news feed. */
export function NewsPanel() {
  return (
    <div className="news-list peer-grid">
      <p className="stub-banner" role="note">
        Local stub feed — fake headlines for desk chrome. Not live news.
      </p>
      {!NEWS.length && <div className="tree-empty">No headlines loaded</div>}
      {NEWS.map((n, idx) => (
        <PeerCard
          key={`${n.time}-${n.title}-${idx}`}
          className="news-item"
          title={n.source}
          status={n.time}
          line={n.title}
          details={`Demo headline · ${n.source} · ${n.time}`}
        />
      ))}
    </div>
  );
}
