/**
 * Lena View drawing-tool catalog (common charting tool names traders expect).
 *
 * Built on Lena View's own canvas renderer and overlays.
 *
 * wire: full Lena behavior · map: closest Lena kind · stub: listed, not drawn yet
 */

import type { DrawToolId } from "./tools";

export type WireStatus = "wire" | "map" | "stub" | "live";

export type CatalogEntry = {
  name: string;
  group: string;
  status: WireStatus;
  /** Lena tool id when selectable */
  tool?: DrawToolId;
  note?: string;
};

/** ~100 common drawing & chrome tools — demand-ordered by category. */
export const LENA_TOOLS_CATALOG: CatalogEntry[] = [
  // Cursors / chrome
  { name: "Cross", group: "Cursors", status: "wire", tool: "cross" },
  { name: "Dot", group: "Cursors", status: "wire", tool: "dot" },
  { name: "Arrow cursor", group: "Cursors", status: "wire", tool: "cursor" },
  { name: "Eraser", group: "Cursors", status: "map", tool: "remove", note: "Clear / remove drawings" },

  // Trend
  { name: "Trend Line", group: "Trend", status: "wire", tool: "trend" },
  { name: "Ray", group: "Trend", status: "wire", tool: "ray" },
  { name: "Info Line", group: "Trend", status: "wire", tool: "info" },
  { name: "Extended Line", group: "Trend", status: "wire", tool: "extended" },
  { name: "Trend Angle", group: "Trend", status: "wire", tool: "trendAngle" },
  { name: "Horizontal Line", group: "Trend", status: "wire", tool: "horz" },
  { name: "Horizontal Ray", group: "Trend", status: "wire", tool: "horzRay" },
  { name: "Vertical Line", group: "Trend", status: "wire", tool: "vert" },
  { name: "Cross Line", group: "Trend", status: "wire", tool: "crossLine" },
  { name: "Parallel Channel", group: "Trend", status: "wire", tool: "parallel" },
  { name: "Regression Trend", group: "Trend", status: "wire", tool: "regres" },
  { name: "Flat Top/Bottom", group: "Trend", status: "wire", tool: "flatTop" },
  { name: "Disjoint Channel", group: "Trend", status: "wire", tool: "disjoint" },

  // Pitchfork
  { name: "Andrews Pitchfork", group: "Pitchfork", status: "wire", tool: "pitchfork" },
  { name: "Schiff Pitchfork", group: "Pitchfork", status: "wire", tool: "schiff" },
  { name: "Modified Schiff", group: "Pitchfork", status: "wire", tool: "modifiedSchiff" },
  { name: "Inside Pitchfork", group: "Pitchfork", status: "wire", tool: "insidePitchfork" },

  // Fib / Gann
  { name: "Fib Retracement", group: "Fib/Gann", status: "wire", tool: "fibRetrace" },
  { name: "Trend-Based Fib Extension", group: "Fib/Gann", status: "wire", tool: "fibExt" },
  { name: "Fib Channel", group: "Fib/Gann", status: "wire", tool: "fibChannel" },
  { name: "Fib Time Zone", group: "Fib/Gann", status: "wire", tool: "fibTimezone" },
  { name: "Fib Speed Resistance Fan", group: "Fib/Gann", status: "wire", tool: "fibSpeed" },
  { name: "Trend-Based Fib Time", group: "Fib/Gann", status: "wire", tool: "fibTrendTime" },
  { name: "Fib Circles", group: "Fib/Gann", status: "wire", tool: "fibCircles" },
  { name: "Fib Spiral", group: "Fib/Gann", status: "wire", tool: "fibSpiral" },
  { name: "Fib Speed Resistance Arcs", group: "Fib/Gann", status: "wire", tool: "fibSpeedArcs" },
  { name: "Fib Wedge", group: "Fib/Gann", status: "wire", tool: "fibWedge" },
  { name: "Pitchfan", group: "Fib/Gann", status: "wire", tool: "pitchfan" },
  { name: "Gann Box", group: "Fib/Gann", status: "wire", tool: "gannBox" },
  { name: "Gann Square", group: "Fib/Gann", status: "wire", tool: "gannSquare" },
  { name: "Gann Square Fixed", group: "Fib/Gann", status: "wire", tool: "gannSquareFixed", note: "Square fixed to price and time coordinates" },
  { name: "Gann Fan", group: "Fib/Gann", status: "wire", tool: "gannFan" },

  // Shapes
  { name: "Brush", group: "Shapes", status: "wire", tool: "brush" },
  { name: "Highlighter", group: "Shapes", status: "wire", tool: "highlighter" },
  { name: "Rectangle", group: "Shapes", status: "wire", tool: "rect" },
  { name: "Rotated Rectangle", group: "Shapes", status: "wire", tool: "rotatedRect" },
  { name: "Circle", group: "Shapes", status: "wire", tool: "circle" },
  { name: "Ellipse", group: "Shapes", status: "wire", tool: "ellipse" },
  { name: "Triangle", group: "Shapes", status: "wire", tool: "triangle" },
  { name: "Polyline", group: "Shapes", status: "wire", tool: "polyline" },
  { name: "Path", group: "Shapes", status: "wire", tool: "path" },
  { name: "Curve", group: "Shapes", status: "wire", tool: "curve" },
  { name: "Double Curve", group: "Shapes", status: "wire", tool: "doubleCurve" },
  { name: "Arc", group: "Shapes", status: "wire", tool: "arc" },

  // Annotations (+ Lena tweet pin — TV had X-link annotations)
  { name: "Text", group: "Annotation", status: "wire", tool: "text" },
  { name: "Note", group: "Annotation", status: "wire", tool: "note" },
  { name: "Anchored Text", group: "Annotation", status: "wire", tool: "anchoredText" },
  { name: "Signpost", group: "Annotation", status: "wire", tool: "signpost" },
  { name: "Callout", group: "Annotation", status: "wire", tool: "callout" },
  { name: "Comment", group: "Annotation", status: "map", tool: "note" },
  { name: "Price Label", group: "Annotation", status: "map", tool: "priceNote", note: "Maps to Price Note" },
  { name: "Price Note", group: "Annotation", status: "wire", tool: "priceNote" },
  { name: "Arrow Marker", group: "Annotation", status: "wire", tool: "arrowMarker" },
  { name: "Arrow", group: "Annotation", status: "wire", tool: "arrow" },
  { name: "Arrow Mark Up", group: "Annotation", status: "wire", tool: "arrowMarkUp" },
  { name: "Arrow Mark Down", group: "Annotation", status: "wire", tool: "arrowMarkDown" },
  { name: "Arrow Mark Left", group: "Annotation", status: "wire", tool: "arrowMarkLeft" },
  { name: "Arrow Mark Right", group: "Annotation", status: "wire", tool: "arrowMarkRight" },
  { name: "Flag Mark", group: "Annotation", status: "wire", tool: "flag" },
  { name: "Pin", group: "Annotation", status: "map", tool: "note" },
  {
    name: "Tweet / X pin",
    group: "Annotation",
    status: "wire",
    tool: "tweetPin",
    note: "Paste status URL → vertical pin at tweet time (snowflake)",
  },

  // Patterns
  { name: "XABCD Pattern", group: "Patterns", status: "wire", tool: "xabcdPattern" },
  { name: "Cypher Pattern", group: "Patterns", status: "wire", tool: "cypherPattern" },
  { name: "ABCD Pattern", group: "Patterns", status: "wire", tool: "abcdPattern" },
  { name: "Triangle Pattern", group: "Patterns", status: "wire", tool: "trianglePattern" },
  { name: "Three Drives", group: "Patterns", status: "wire", tool: "threeDrives" },
  { name: "Head and Shoulders", group: "Patterns", status: "wire", tool: "headShoulders" },
  { name: "Elliott Impulse (12345)", group: "Patterns", status: "wire", tool: "elliottImpulse" },
  { name: "Elliott Correction (ABC)", group: "Patterns", status: "wire", tool: "elliottCorrection" },
  { name: "Elliott Triangle (ABCDE)", group: "Patterns", status: "wire", tool: "elliottTriangle" },
  { name: "Elliott Double Combo (WXY)", group: "Patterns", status: "wire", tool: "elliottDoubleCombo" },
  {
    name: "Elliott Triple Combo (WXYXZ)",
    group: "Patterns",
    status: "wire",
    tool: "elliottTripleCombo",
  },
  { name: "Cyclic Lines", group: "Patterns", status: "wire", tool: "cyclicLines" },
  { name: "Time Cycles", group: "Patterns", status: "wire", tool: "timeCycles" },
  { name: "Sine Line", group: "Patterns", status: "wire", tool: "sineLine" },

  // Forecast / measure
  { name: "Long Position", group: "Forecast", status: "wire", tool: "longPosition" },
  { name: "Short Position", group: "Forecast", status: "wire", tool: "shortPosition" },
  {
    name: "Forecast",
    group: "Forecast",
    status: "wire",
    tool: "forecast",
    note: "Source-to-target forecast with price change and target status",
  },
  { name: "Bars Pattern", group: "Forecast", status: "wire", tool: "barsPattern", note: "Copy a range of bars as movable ghost candles" },
  {
    name: "Ghost Feed",
    group: "Forecast",
    status: "wire",
    tool: "ghostFeed",
    note: "Synthetic ghost candles between two points",
  },
  {
    name: "Projection",
    group: "Forecast",
    status: "wire",
    tool: "projection",
    note: "Project a reference price move from a third point",
  },
  { name: "Price Range", group: "Measure", status: "map", tool: "measure" },
  { name: "Date Range", group: "Measure", status: "map", tool: "measure" },
  {
    name: "Date and Price Range",
    group: "Measure",
    status: "map",
    tool: "measure",
    note: "Maps to Measure",
  },
  { name: "Sector", group: "Measure", status: "wire", tool: "sector" },
  {
    name: "Fixed Range Volume Profile",
    group: "Measure",
    status: "wire",
    tool: "fixedRangeVp",
    note: "Two-click time range + bucket pane when selected",
  },
  {
    name: "Anchored Volume Profile",
    group: "Measure",
    status: "wire",
    tool: "anchoredVp",
    note: "Click anchor bar — profile through series end",
  },
  {
    name: "Anchored VWAP",
    group: "Measure",
    status: "wire",
    tool: "anchoredVwap",
    note: "Click anchor bar — VWAP through series end",
  },
  { name: "Measure", group: "Measure", status: "wire", tool: "measure" },
  { name: "Zoom", group: "Measure", status: "wire", tool: "zoom" },

  // Icons
  {
    name: "Icon",
    group: "Icons",
    status: "wire",
    tool: "icon",
    note: "Local SVG set (icon:star, …)",
  },
  { name: "Emoji", group: "Icons", status: "wire", tool: "emoji" },
  { name: "Sticker", group: "Icons", status: "wire", tool: "sticker" },

  // Options
  { name: "Magnet (weak/strong)", group: "Options", status: "wire", tool: "magnetWeak" },
  { name: "Stay in Drawing Mode", group: "Options", status: "wire", tool: "stay" },
  { name: "Lock All Drawings", group: "Options", status: "wire", tool: "lock" },
  { name: "Hide All Drawings", group: "Options", status: "wire", tool: "hide" },
  { name: "Remove Drawings", group: "Options", status: "wire", tool: "remove" },
];

export function catalogStats() {
  const wire = LENA_TOOLS_CATALOG.filter((x) => x.status === "wire").length;
  const map = LENA_TOOLS_CATALOG.filter((x) => x.status === "map").length;
  const stub = LENA_TOOLS_CATALOG.filter((x) => x.status === "stub").length;
  const live = LENA_TOOLS_CATALOG.filter((x) => x.status === "live").length;
  return { total: LENA_TOOLS_CATALOG.length, wire, map, stub, live };
}
