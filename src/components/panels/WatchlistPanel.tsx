import { usePersistentState } from "../../hooks/usePersistentState";
import { useEffect, useState } from "react";
import type { DeskState } from "../../hooks/useDeskState";
import {
  isWatchlistFavorite,
  loadWatchlistFavorites,
  toggleWatchlistFavorite,
} from "../../lib/watchlistFavorites";
import { useWatchlistQuotes } from "../../hooks/useWatchlistQuotes";
import { setCompareDragData } from "../../lib/compareDrag";
import { fmtPrice } from "../../lib/format";
import { symbolColor } from "../../lib/symbolColor";

type Props = { desk: DeskState };

export function WatchlistPanel({ desk }: Props) {
  const allRows = useWatchlistQuotes(desk);
  const [favorites, setFavorites] = useState<string[]>(loadWatchlistFavorites);
  const [favoritesOnly, setFavoritesOnly] = usePersistentState("WatchlistPanel.favoritesOnly", false);

  useEffect(() => {
    const refresh = () => setFavorites(loadWatchlistFavorites());
    window.addEventListener("storage", refresh);
    window.addEventListener("lena-watchlist-favorites", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("lena-watchlist-favorites", refresh);
    };
  }, []);

  const favoriteRows = allRows.filter((w) => isWatchlistFavorite(w.symbol, favorites));
  const rows = favoritesOnly
    ? favoriteRows
    : [...favoriteRows, ...allRows.filter((w) => !isWatchlistFavorite(w.symbol, favorites))];

  return (
    <>
      <div className="watch-head">
        <span>Symbol</span>
        <button
          type="button"
          className="hdr-btn"
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly((v) => !v)}
        >
          Favorites ({favoriteRows.length})
        </button>
        <span>Last / Chg%</span>
      </div>
      <p className="watch-drag-hint">Drag a row onto the chart to compare</p>
      <div className="watch-grid peer-layout">
        {!rows.length && (
          <div className="tree-empty">
            {favoritesOnly ? "No favorite symbols" : "No symbols loaded"}
          </div>
        )}
        {rows.map((w) => {
          const favorite = isWatchlistFavorite(w.symbol, favorites);
          const chg = Number.isFinite(w.changePct) ? w.changePct : 0;
          const up = chg >= 0;
          const active = desk.symbol.symbol === w.symbol;
          return (
            <div
              key={w.symbol}
              className={`watch-row${active ? " active" : ""}`}
              aria-current={active ? "true" : undefined}
              draggable
              onDragStart={(e) => {
                setCompareDragData(e.dataTransfer, w.symbol);
              }}
              onClick={() => desk.pickSymbol(w)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  desk.pickSymbol(w);
                }
              }}
              role="button"
              tabIndex={0}
              title="Click to chart · drag to compare"
            >
              <div className="watch-sym">
                <span
                  className="watch-swatch"
                  style={{ background: symbolColor(w.symbol) }}
                  aria-hidden
                />
                <button
                  type="button"
                  className="watch-favorite"
                  aria-label={`${favorite ? "Remove" : "Add"} ${w.symbol} ${favorite ? "from" : "to"} favorites`}
                  aria-pressed={favorite}
                  title={favorite ? "Remove from favorites" : "Add to favorites"}
                  onClick={(e) => {
                    e.stopPropagation();
                    setFavorites(toggleWatchlistFavorite(w.symbol, loadWatchlistFavorites()));
                    window.dispatchEvent(new Event("lena-watchlist-favorites"));
                  }}
                >
                  {favorite ? "★" : "☆"}
                </button>{" "}
                {w.symbol}
                <span>
                  {w.exchange} · {w.name}
                </span>
              </div>
              <div className="watch-last">{fmtPrice(w.last)}</div>
              <div className={`watch-chg ${up ? "up" : "dn"}`}>
                {up ? "+" : ""}
                {chg.toFixed(2)}%
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
