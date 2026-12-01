/**
 * Public TradingView drawing-tool names (from their Help Center / drawings list)
 * mapped onto Lena View implementations.
 *
 * We do NOT ship TradingView’s proprietary Charting Library. This is an open
 * catalog so people can see coverage vs the tools traders actually ask for.
 *
 * wire: full Lena behavior · map: closest Lena kind · stub: listed, not drawn yet
 */

import type { DrawToolId } from "./tools";

export type WireStatus = "wire" | "map" | "stub";

export type CatalogEntry = {
  name: string;
  group: string;
  status: WireStatus;
  /** Lena tool id when selectable */
  tool?: DrawToolId;
  note?: string;
};

/** ~100 community / TV-listed drawing & chrome tools — demand-ordered by category. */
export const TV_TOOLS_CATALOG: CatalogEntry[] = [
  // Cursors / chrome
  { name: "Cross", group: "Cursors", status: "wire", tool: "cross" },
  { name: "Dot", group: "Cursors", status: "wire", tool: "dot" },
  { name: "Arrow cursor", group: "Cursors", status: "wire", tool: "cursor" },
  { name: "Eraser", group: "Cursors", status: "map", tool: "remove", note: "Clear / remove drawings" },

  // Trend
  { name: "Trend Line", group: "Trend", status: "wire", tool: "trend" },
  { name: "Ray", group: "Trend", status: "wire", tool: "ray" },
  { name: "Info Line", group: "Trend", status: "map", tool: "info" },
  { name: "Extended Line", group: "Trend", status: "wire", tool: "extended" },
  { name: "Trend Angle", group: "Trend", status: "map", tool: "trendAngle" },
  { name: "Horizontal Line", group: "Trend", status: "wire", tool: "horz" },
  { name: "Horizontal Ray", group: "Trend", status: "wire", tool: "horzRay" },
  { name: "Vertical Line", group: "Trend", status: "wire", tool: "vert" },
  { name: "Cross Line", group: "Trend", status: "map", tool: "crossLine" },
  { name: "Parallel Channel", group: "Trend", status: "wire", tool: "parallel" },
  { name: "Regression Trend", group: "Trend", status: "map", tool: "regres" },
  { name: "Flat Top/Bottom", group: "Trend", status: "map", tool: "parallel" },
  { name: "Disjoint Channel", group: "Trend", status: "map", tool: "disjoint" },

  // Pitchfork
  { name: "Andrews Pitchfork", group: "Pitchfork", status: "map", tool: "pitchfork" },
  { name: "Schiff Pitchfork", group: "Pitchfork", status: "map", tool: "schiff" },
  { name: "Modified Schiff", group: "Pitchfork", status: "map", tool: "modifiedSchiff" },
  { name: "Inside Pitchfork", group: "Pitchfork", status: "map", tool: "insidePitchfork" },

  // Fib / Gann
  { name: "Fib Retracement", group: "Fib/Gann", status: "wire", tool: "fibRetrace" },
  { name: "Trend-Based Fib Extension", group: "Fib/Gann", status: "map", tool: "fibExt" },
  { name: "Fib Channel", group: "Fib/Gann", status: "map", tool: "fibChannel" },
  { name: "Fib Time Zone", group: "Fib/Gann", status: "map", tool: "fibTimezone" },
  { name: "Fib Speed Resistance Fan", group: "Fib/Gann", status: "map", tool: "fibSpeed" },
  { name: "Trend-Based Fib Time", group: "Fib/Gann", status: "map", tool: "fibTimezone" },
  { name: "Fib Circles", group: "Fib/Gann", status: "stub", note: "Queued" },
  { name: "Fib Spiral", group: "Fib/Gann", status: "stub", note: "Queued" },
  { name: "Fib Speed Resistance Arcs", group: "Fib/Gann", status: "stub", note: "Queued" },
  { name: "Fib Wedge", group: "Fib/Gann", status: "stub", note: "Queued" },
  { name: "Pitchfan", group: "Fib/Gann", status: "stub", note: "Queued" },
  { name: "Gann Box", group: "Fib/Gann", status: "map", tool: "gannBox" },
  { name: "Gann Square", group: "Fib/Gann", status: "map", tool: "gannSquare" },
  { name: "Gann Square Fixed", group: "Fib/Gann", status: "map", tool: "gannSquare" },
  { name: "Gann Fan", group: "Fib/Gann", status: "map", tool: "gannFan" },

  // Shapes
  { name: "Brush", group: "Shapes", status: "stub", note: "Queued" },
  { name: "Highlighter", group: "Shapes", status: "stub", note: "Queued" },
  { name: "Rectangle", group: "Shapes", status: "wire", tool: "rect" },
  { name: "Rotated Rectangle", group: "Shapes", status: "map", tool: "rotatedRect" },
  { name: "Circle", group: "Shapes", status: "map", tool: "ellipse" },
  { name: "Ellipse", group: "Shapes", status: "wire", tool: "ellipse" },
  { name: "Triangle", group: "Shapes", status: "wire", tool: "triangle" },
  { name: "Polyline", group: "Shapes", status: "map", tool: "polyline" },
  { name: "Path", group: "Shapes", status: "map", tool: "path" },
  { name: "Curve", group: "Shapes", status: "map", tool: "curve" },
  { name: "Double Curve", group: "Shapes", status: "map", tool: "doubleCurve" },
  { name: "Arc", group: "Shapes", status: "map", tool: "arc" },

  // Annotations (+ Lena tweet pin — TV had X-link annotations)
  { name: "Text", group: "Annotation", status: "wire", tool: "text" },
  { name: "Note", group: "Annotation", status: "wire", tool: "note" },
  { name: "Anchored Text", group: "Annotation", status: "map", tool: "anchoredText" },
  { name: "Signpost", group: "Annotation", status: "map", tool: "signpost" },
  { name: "Callout", group: "Annotation", status: "map", tool: "callout" },
  { name: "Comment", group: "Annotation", status: "map", tool: "note" },
  { name: "Price Label", group: "Annotation", status: "map", tool: "priceNote" },
  { name: "Price Note", group: "Annotation", status: "wire", tool: "priceNote" },
  { name: "Arrow Marker", group: "Annotation", status: "wire", tool: "arrowMarker" },
  { name: "Arrow", group: "Annotation", status: "wire", tool: "arrow" },
  { name: "Arrow Mark Up", group: "Annotation", status: "wire", tool: "arrowMarkUp" },
  { name: "Arrow Mark Down", group: "Annotation", status: "wire", tool: "arrowMarkDown" },
  { name: "Arrow Mark Left", group: "Annotation", status: "map", tool: "arrow" },
  { name: "Arrow Mark Right", group: "Annotation", status: "map", tool: "arrow" },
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
  { name: "XABCD Pattern", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Cypher Pattern", group: "Patterns", status: "stub", note: "Queued" },
  { name: "ABCD Pattern", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Triangle Pattern", group: "Patterns", status: "map", tool: "triangle" },
  { name: "Three Drives", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Head and Shoulders", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Elliott Impulse (12345)", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Elliott Correction (ABC)", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Elliott Triangle (ABCDE)", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Elliott Double Combo (WXY)", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Elliott Triple Combo (WXYXZ)", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Cyclic Lines", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Time Cycles", group: "Patterns", status: "stub", note: "Queued" },
  { name: "Sine Line", group: "Patterns", status: "stub", note: "Queued" },

  // Forecast / measure
  { name: "Long Position", group: "Forecast", status: "wire", tool: "longPosition" },
  { name: "Short Position", group: "Forecast", status: "wire", tool: "shortPosition" },
  { name: "Forecast", group: "Forecast", status: "map", tool: "forecast" },
  { name: "Bars Pattern", group: "Forecast", status: "map", tool: "barsPattern" },
  { name: "Ghost Feed", group: "Forecast", status: "map", tool: "ghostFeed" },
  { name: "Projection", group: "Forecast", status: "map", tool: "projection" },
  { name: "Price Range", group: "Measure", status: "map", tool: "measure" },
  { name: "Date Range", group: "Measure", status: "map", tool: "measure" },
  { name: "Date and Price Range", group: "Measure", status: "wire", tool: "measure" },
  { name: "Sector", group: "Measure", status: "stub", note: "Queued" },
  { name: "Anchored VWAP", group: "Measure", status: "stub", note: "Prefer indicator path" },
  { name: "Fixed Range Volume Profile", group: "Measure", status: "stub", note: "Queued" },
  { name: "Anchored Volume Profile", group: "Measure", status: "stub", note: "Queued" },
  { name: "Measure", group: "Measure", status: "wire", tool: "measure" },
  { name: "Zoom", group: "Measure", status: "wire", tool: "zoom" },

  // Icons
  { name: "Icon", group: "Icons", status: "map", tool: "icon" },
  { name: "Emoji", group: "Icons", status: "map", tool: "emoji" },
  { name: "Sticker", group: "Icons", status: "map", tool: "sticker" },

  // Options
  { name: "Magnet (weak/strong)", group: "Options", status: "wire", tool: "magnetWeak" },
  { name: "Stay in Drawing Mode", group: "Options", status: "wire", tool: "stay" },
  { name: "Lock All Drawings", group: "Options", status: "wire", tool: "lock" },
  { name: "Hide All Drawings", group: "Options", status: "wire", tool: "hide" },
  { name: "Remove Drawings", group: "Options", status: "wire", tool: "remove" },
];

export function catalogStats() {
  const wire = TV_TOOLS_CATALOG.filter((x) => x.status === "wire").length;
  const map = TV_TOOLS_CATALOG.filter((x) => x.status === "map").length;
  const stub = TV_TOOLS_CATALOG.filter((x) => x.status === "stub").length;
  return { total: TV_TOOLS_CATALOG.length, wire, map, stub };
}
