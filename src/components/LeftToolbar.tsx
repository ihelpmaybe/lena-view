import { useEffect, useRef, useState } from "react";
import {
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
  fibRetrace: ["fibRetrace", "fibExt", "fibChannel", "fibSpeed", "fibTimezone"],
  pitchfork: ["pitchfork", "schiff", "modifiedSchiff", "insidePitchfork", "gannBox", "gannFan", "gannSquare"],
  parallel: ["parallel", "regres", "disjoint"],
  rect: ["rect", "rotatedRect", "ellipse", "triangle", "polyline", "path", "arc", "curve", "doubleCurve"],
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
    "flag",
    "longPosition",
    "shortPosition",
    "forecast",
    "barsPattern",
    "ghostFeed",
    "projection",
  ],
  measure: ["measure"],
  zoom: ["zoom"],
};

const LABELS: Record<string, string> = {
  cursor: "Cursor",
  cross: "Cross",
  dot: "Dot",
  trend: "Trend Line",
  ray: "Ray",
  info: "Info Line",
  extended: "Extended Line",
  trendAngle: "Trend Angle",
  horz: "Horizontal Line",
  horzRay: "Horizontal Ray",
  vert: "Vertical Line",
  crossLine: "Cross Line",
  fibRetrace: "Fib Retracement",
  fibExt: "Fib Extension",
  fibChannel: "Fib Channel",
  fibSpeed: "Fib Speed Fan",
  fibTimezone: "Fib Time Zone",
  pitchfork: "Pitchfork",
  schiff: "Schiff Pitchfork",
  modifiedSchiff: "Modified Schiff",
  insidePitchfork: "Inside Pitchfork",
  gannBox: "Gann Box",
  gannFan: "Gann Fan",
  gannSquare: "Gann Square",
  parallel: "Parallel Channel",
  regres: "Regression Trend",
  disjoint: "Disjoint Channel",
  rect: "Rectangle",
  rotatedRect: "Rotated Rectangle",
  ellipse: "Ellipse",
  triangle: "Triangle",
  polyline: "Polyline",
  path: "Path",
  arc: "Arc",
  curve: "Curve",
  doubleCurve: "Double Curve",
  text: "Text",
  anchoredText: "Anchored Text",
  note: "Note",
  signpost: "Signpost",
  callout: "Callout",
  priceNote: "Price Note",
  arrowMarker: "Arrow Marker",
  arrow: "Arrow",
  arrowMarkUp: "Arrow Up",
  arrowMarkDown: "Arrow Down",
  flag: "Flag",
  icon: "Icons",
  emoji: "Emoji",
  sticker: "Sticker",
  longPosition: "Long Position",
  shortPosition: "Short Position",
  forecast: "Forecast",
  barsPattern: "Bars Pattern",
  ghostFeed: "Ghost Feed",
  projection: "Projection",
  measure: "Measure",
  zoom: "Zoom In",
  tweetPin: "Tweet pin",
  magnetWeak: "Magnet",
  stay: "Stay in Drawing Mode",
  lock: "Lock All Drawings",
  hide: "Hide All Drawings",
  remove: "Remove Drawings",
};

type Props = { desk: DeskState };

export function LeftToolbar({ desk }: Props) {
  const [fly, setFly] = useState<DrawToolId | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!fly) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setFly(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [fly]);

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
      return;
    }
    desk.setTool(id);
    setFly(null);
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
    return LABELS[id] ?? id;
  };

  return (
    <aside className="left-rail" aria-label="Drawing tools" ref={rootRef}>
      {LEFT_RAIL_PRIMARY.map((id) => {
        const items = GROUP_FLYOUT[id] ?? [];
        return (
          <div key={id} className="rail-slot">
            <button
              type="button"
              className={`rail-btn${isActive(id) ? " active" : ""}`}
              title={tipFor(id)}
              onClick={() => pick(id)}
              onContextMenu={(e) => {
                e.preventDefault();
                if (items.length > 1) setFly(fly === id ? null : id);
              }}
              onDoubleClick={() => {
                if (items.length > 1) setFly(fly === id ? null : id);
              }}
            >
              <ToolIcon id={id} />
              {items.length > 1 && (
                <span
                  className="fly"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFly(fly === id ? null : id);
                  }}
                >
                  ▾
                </span>
              )}
              <span className="tip">{tipFor(id)}</span>
            </button>
            {fly === id && items.length > 1 && (
              <div className="flyout">
                {items.map((fid) => (
                  <button
                    key={fid}
                    type="button"
                    className={`menu-item${desk.tool === fid ? " active" : ""}`}
                    onClick={() => pick(fid)}
                  >
                    <span className="menu-ico">
                      <ToolIcon id={fid} size={16} />
                    </span>
                    <span>{LABELS[fid] ?? fid}</span>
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
        onClick={() => desk.setShowToolsCatalog(true)}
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
          onClick={() => pick(id)}
        >
          <ToolIcon id={id} />
          <span className="tip">{tipFor(id)}</span>
        </button>
      ))}
    </aside>
  );
}
