import { useEffect, useRef, useState } from "react";
import {
  DRAW_TOOLS,
  LEFT_RAIL_OPTIONS,
  LEFT_RAIL_PRIMARY,
  type DrawToolId,
} from "../data/tools";
import type { DeskState } from "../hooks/useDeskState";
import { ToolIcon } from "./ToolIcons";

const GROUP_FLYOUT: Record<string, DrawToolId[]> = {
  cursor: ["cursor", "cross", "dot"],
  trend: ["trend", "ray", "info", "extended", "trendAngle", "horz", "horzRay", "vert", "crossLine"],
  horz: ["horz", "horzRay", "vert", "crossLine"],
  fibRetrace: ["fibRetrace", "fibExt", "fibChannel", "fibCircles", "fibSpeed", "fibTimezone", "fibTrendTime"],
  pitchfork: ["pitchfork", "pitchfan", "schiff", "modifiedSchiff", "insidePitchfork", "gannBox", "gannFan", "gannSquare", "gannSquareFixed"],
  parallel: ["parallel", "regres", "disjoint", "flatTop"],
  rect: ["rect", "rotatedRect", "ellipse", "circle", "triangle", "polyline", "path", "arc", "curve", "doubleCurve"],
  text: ["text", "anchoredText", "note", "signpost", "callout", "priceNote"],
  tweetPin: ["tweetPin"],
  icon: [
    "emoji",
    "sticker",
    "icon",
    "arrowMarker",
    "arrow",
    "arrowMarkUp",
    "arrowMarkDown",
    "arrowMarkLeft",
    "arrowMarkRight",
    "flag",
    "trianglePattern",
    "longPosition",
    "shortPosition",
    "forecast",
    "barsPattern",
    "ghostFeed",
    "projection",
    "abcdPattern",
    "xabcdPattern",
    "cypherPattern",
    "threeDrives",
    "headShoulders",
    "elliottImpulse",
    "elliottCorrection",
    "elliottTriangle",
    "elliottDoubleCombo",
    "elliottTripleCombo",
    "timeCycles",
    "cyclicLines",
  ],
  measure: ["measure", "fixedRangeVp", "anchoredVp", "anchoredVwap"],
  zoom: ["zoom"],
};

const LABEL_BY_ID: Record<string, string> = Object.fromEntries(
  DRAW_TOOLS.map((t) => [t.id, t.label]),
);

type Props = { desk: DeskState };

export function LeftToolbar({ desk }: Props) {
  const [fly, setFly] = useState<DrawToolId | null>(null);
  const [flyUp, setFlyUp] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!fly) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setFly(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setFly(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [fly]);

  const toggleFlyout = (id: DrawToolId, anchor: HTMLElement | null) => {
    if (fly === id) {
      setFly(null);
      return;
    }
    const rect = anchor?.getBoundingClientRect();
    setFlyUp(Boolean(rect && rect.top > window.innerHeight * 0.45));
    setFly(id);
  };

  const pick = (id: DrawToolId) => {
    if (id === "magnetWeak") {
      desk.setMagnet((m) => (m === "off" ? "weak" : m === "weak" ? "strong" : "off"));
      return;
    }
    if (id === "stay") {
      desk.setStayInDrawing((v) => !v);
      return;
    }
    if (id === "lock") {
      desk.setLockDrawings((v) => !v);
      return;
    }
    if (id === "hide") {
      desk.setHideDrawings((v) => !v);
      return;
    }
    if (id === "remove") {
      desk.clearDrawings();
      return;
    }
    if (id === "tweetPin") {
      desk.setShowTweetPaste(true);
      desk.setTool("cursor");
      setFly(null);
      if (desk.mobileLeftRailOpen) desk.setMobileLeftRailOpen(false);
      return;
    }
    desk.setTool(id);
    setFly(null);
    if (desk.mobileLeftRailOpen) desk.setMobileLeftRailOpen(false);
  };

  const isActive = (id: DrawToolId) => {
    if (id === "magnetWeak") return desk.magnet !== "off";
    if (id === "stay") return desk.stayInDrawing;
    if (id === "lock") return desk.lockDrawings;
    if (id === "hide") return desk.hideDrawings;
    if (GROUP_FLYOUT[id]?.includes(desk.tool)) return true;
    return desk.tool === id;
  };

  const tipFor = (id: DrawToolId) => {
    if (id === "magnetWeak") {
      return desk.magnet === "strong"
        ? "Strong Magnet"
        : desk.magnet === "weak"
          ? "Weak Magnet"
          : "Magnet Off";
    }
    return LABEL_BY_ID[id] ?? id;
  };

  return (
    <aside className="left-rail" aria-label="Drawing tools" ref={rootRef}>
      <div className="rail-favorites" aria-label="Favorite tools">
        {desk.toolFavorites.map((id) => (
          <button
            key={id}
            type="button"
            className={`rail-btn rail-fav${desk.tool === id ? " active" : ""}`}
            title={`${tipFor(id)} (favorite)`}
            aria-label={`${tipFor(id)} (favorite)`}
            onClick={() => pick(id)}
            onContextMenu={(e) => {
              e.preventDefault();
              desk.toggleFavoriteTool(id);
            }}
          >
            <ToolIcon id={id} />
          </button>
        ))}
      </div>
      <div className="rail-sep" />
      {LEFT_RAIL_PRIMARY.map((id) => {
        const items = GROUP_FLYOUT[id] ?? [];
        const hasFlyout = items.length > 1;
        return (
          <div key={id} className="rail-slot">
            <button
              type="button"
              className={`rail-btn${isActive(id) ? " active" : ""}`}
              title={tipFor(id)}
              aria-label={tipFor(id)}
              aria-haspopup={hasFlyout ? "menu" : undefined}
              aria-expanded={hasFlyout ? fly === id : undefined}
              onClick={() => pick(id)}
              onKeyDown={(e) => {
                if (hasFlyout && (e.key === "ArrowRight" || e.key === "ArrowDown")) {
                  e.preventDefault();
                  toggleFlyout(id, e.currentTarget);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                if (hasFlyout) toggleFlyout(id, e.currentTarget);
              }}
              onDoubleClick={(e) => {
                if (hasFlyout) toggleFlyout(id, e.currentTarget);
              }}
            >
              <ToolIcon id={id} />
              {hasFlyout && (
                <span
                  className="fly"
                  aria-hidden="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFlyout(id, e.currentTarget.parentElement);
                  }}
                >
                  ▾
                </span>
              )}
              <span className="tip">{tipFor(id)}</span>
            </button>
            {fly === id && hasFlyout && (
              <div
                className="flyout"
                role="menu"
                aria-label={`${tipFor(id)} tools`}
                style={flyUp ? { top: "auto", bottom: 0 } : undefined}
              >
                {items.map((fid) => (
                  <button
                    key={fid}
                    type="button"
                    role="menuitem"
                    className={`menu-item${desk.tool === fid ? " active" : ""}`}
                    onClick={() => pick(fid)}
                  >
                    <span className="menu-ico">
                      <ToolIcon id={fid} size={16} />
                    </span>
                    <span>{LABEL_BY_ID[fid] ?? fid}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <div className="rail-sep" />
      <button
        type="button"
        className="rail-btn"
        title="All drawing tools"
        aria-label="All drawing tools"
        onClick={() => {
          setFly(null);
          desk.setShowToolsCatalog(true);
        }}
      >
        <span style={{ fontSize: 11, fontWeight: 700 }}>100</span>
        <span className="tip">All tools</span>
      </button>
      <div className="rail-spacer" />
      <div className="rail-sep" />

      {LEFT_RAIL_OPTIONS.map((id) => (
        <button
          key={id}
          type="button"
          className={`rail-btn${isActive(id) ? " active" : ""}`}
          title={tipFor(id)}
          aria-label={tipFor(id)}
          aria-pressed={id !== "remove" ? isActive(id) : undefined}
          onClick={() => pick(id)}
        >
          <ToolIcon id={id} />
          <span className="tip">{tipFor(id)}</span>
        </button>
      ))}
    </aside>
  );
}
