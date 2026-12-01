import { NEWS } from "../../data/markets";

export function NewsPanel() {
  return (
    <div className="news-list">
      {NEWS.map((n) => (
        <div key={n.time + n.title} className="news-item">
          <div className="meta">
            {n.time} · {n.source}
          </div>
          <div>{n.title}</div>
        </div>
      ))}
    </div>
  );
}
