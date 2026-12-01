export type DrawToolId =
  | "cursor"
  | "cross"
  | "dot"
  | "trend"
  | "ray"
  | "info"
  | "extended"
  | "trendAngle"
  | "horz"
  | "horzRay"
  | "vert"
  | "crossLine"
  | "fibRetrace"
  | "fibExt"
  | "fibChannel"
  | "fibSpeed"
  | "fibTimezone"
  | "gannBox"
  | "gannFan"
  | "gannSquare"
  | "pitchfork"
  | "schiff"
  | "modifiedSchiff"
  | "insidePitchfork"
  | "parallel"
  | "regres"
  | "disjoint"
  | "rect"
  | "rotatedRect"
  | "ellipse"
  | "triangle"
  | "polyline"
  | "path"
  | "arc"
  | "curve"
  | "doubleCurve"
  | "text"
  | "anchoredText"
  | "note"
  | "signpost"
  | "callout"
  | "priceNote"
  | "arrowMarker"
  | "arrow"
  | "arrowMarkUp"
  | "arrowMarkDown"
  | "flag"
  | "emoji"
  | "sticker"
  | "icon"
  | "longPosition"
  | "shortPosition"
  | "forecast"
  | "barsPattern"
  | "ghostFeed"
  | "projection"
  | "measure"
  | "zoom"
  | "tweetPin"
  | "magnetWeak"
  | "magnetStrong"
  | "stay"
  | "lock"
  | "hide"
  | "remove";

export type ToolDef = {
  id: DrawToolId;
  label: string;
  tip: string;
  group:
    | "pointer"
    | "lines"
    | "fib"
    | "gann"
    | "pitchfork"
    | "shapes"
    | "annotation"
    | "patterns"
    | "measure"
    | "options";
  glyph: string;
};

export const DRAW_TOOLS: ToolDef[] = [
  { id: "cursor", label: "Cursor", tip: "Crosshair / cursor", group: "pointer", glyph: "↖" },
  { id: "cross", label: "Cross", tip: "Dot crosshair", group: "pointer", glyph: "＋" },
  { id: "dot", label: "Dot", tip: "Dot tool", group: "pointer", glyph: "·" },
  { id: "trend", label: "Trend Line", tip: "Trend Line", group: "lines", glyph: "／" },
  { id: "ray", label: "Ray", tip: "Ray", group: "lines", glyph: "↗" },
  { id: "info", label: "Info Line", tip: "Info Line", group: "lines", glyph: "ℹ" },
  { id: "extended", label: "Extended Line", tip: "Extended Line", group: "lines", glyph: "↔" },
  { id: "trendAngle", label: "Trend Angle", tip: "Trend Angle", group: "lines", glyph: "∠" },
  { id: "horz", label: "Horizontal Line", tip: "Horizontal Line", group: "lines", glyph: "—" },
  { id: "horzRay", label: "Horizontal Ray", tip: "Horizontal Ray", group: "lines", glyph: "→" },
  { id: "vert", label: "Vertical Line", tip: "Vertical Line", group: "lines", glyph: "|" },
  { id: "crossLine", label: "Cross Line", tip: "Cross Line", group: "lines", glyph: "┼" },
  { id: "fibRetrace", label: "Fib Retracement", tip: "Fib Retracement", group: "fib", glyph: "𝔽" },
  { id: "fibExt", label: "Fib Extension", tip: "Trend-Based Fib Extension", group: "fib", glyph: "𝔽+" },
  { id: "fibChannel", label: "Fib Channel", tip: "Fib Channel", group: "fib", glyph: "𝐹𝑐" },
  { id: "fibSpeed", label: "Fib Speed Fan", tip: "Fib Speed Resistance Fan", group: "fib", glyph: "𝐹ƒ" },
  { id: "fibTimezone", label: "Fib Time Zone", tip: "Fib Time Zone", group: "fib", glyph: "𝐹𝑡" },
  { id: "gannBox", label: "Gann Box", tip: "Gann Box", group: "gann", glyph: "▣" },
  { id: "gannFan", label: "Gann Fan", tip: "Gann Fan", group: "gann", glyph: "⌬" },
  { id: "gannSquare", label: "Gann Square", tip: "Gann Square", group: "gann", glyph: "▢" },
  { id: "pitchfork", label: "Pitchfork", tip: "Andrews Pitchfork", group: "pitchfork", glyph: "⋔" },
  { id: "schiff", label: "Schiff Pitchfork", tip: "Schiff Pitchfork", group: "pitchfork", glyph: "⋔ₛ" },
  { id: "modifiedSchiff", label: "Modified Schiff", tip: "Modified Schiff Pitchfork", group: "pitchfork", glyph: "⋔ₘ" },
  { id: "insidePitchfork", label: "Inside Pitchfork", tip: "Inside Pitchfork", group: "pitchfork", glyph: "⋔ᵢ" },
  { id: "parallel", label: "Parallel Channel", tip: "Parallel Channel", group: "shapes", glyph: "☰" },
  { id: "regres", label: "Regression Trend", tip: "Regression Trend", group: "shapes", glyph: "≈" },
  { id: "disjoint", label: "Disjoint Channel", tip: "Disjoint Channel", group: "shapes", glyph: "⫽" },
  { id: "rect", label: "Rectangle", tip: "Rectangle", group: "shapes", glyph: "▭" },
  { id: "rotatedRect", label: "Rotated Rectangle", tip: "Rotated Rectangle", group: "shapes", glyph: "▱" },
  { id: "ellipse", label: "Ellipse", tip: "Ellipse", group: "shapes", glyph: "◯" },
  { id: "triangle", label: "Triangle", tip: "Triangle", group: "shapes", glyph: "△" },
  { id: "polyline", label: "Polyline", tip: "Polyline", group: "shapes", glyph: "↯" },
  { id: "path", label: "Path", tip: "Path", group: "shapes", glyph: "⟳" },
  { id: "arc", label: "Arc", tip: "Arc", group: "shapes", glyph: "⌒" },
  { id: "curve", label: "Curve", tip: "Curve", group: "shapes", glyph: "∿" },
  { id: "doubleCurve", label: "Double Curve", tip: "Double Curve", group: "shapes", glyph: "≈∿" },
  { id: "text", label: "Text", tip: "Text", group: "annotation", glyph: "T" },
  { id: "anchoredText", label: "Anchored Text", tip: "Anchored Text", group: "annotation", glyph: "𝗧" },
  { id: "note", label: "Note", tip: "Note", group: "annotation", glyph: "📝" },
  { id: "signpost", label: "Signpost", tip: "Signpost", group: "annotation", glyph: "⚑" },
  { id: "callout", label: "Callout", tip: "Callout", group: "annotation", glyph: "💬" },
  { id: "priceNote", label: "Price Note", tip: "Price Note", group: "annotation", glyph: "$" },
  { id: "arrowMarker", label: "Arrow Marker", tip: "Arrow Marker", group: "annotation", glyph: "➤" },
  { id: "arrow", label: "Arrow", tip: "Arrow", group: "annotation", glyph: "→" },
  { id: "arrowMarkUp", label: "Arrow Mark Up", tip: "Arrow Mark Up", group: "annotation", glyph: "↑" },
  { id: "arrowMarkDown", label: "Arrow Mark Down", tip: "Arrow Mark Down", group: "annotation", glyph: "↓" },
  { id: "flag", label: "Flag Mark", tip: "Flag Mark", group: "annotation", glyph: "🚩" },
  { id: "longPosition", label: "Long Position", tip: "Long Position", group: "patterns", glyph: "L" },
  { id: "shortPosition", label: "Short Position", tip: "Short Position", group: "patterns", glyph: "S" },
  { id: "forecast", label: "Forecast", tip: "Forecast", group: "patterns", glyph: "📈" },
  { id: "barsPattern", label: "Bars Pattern", tip: "Bars Pattern", group: "patterns", glyph: "▥" },
  { id: "ghostFeed", label: "Ghost Feed", tip: "Ghost Feed", group: "patterns", glyph: "👻" },
  { id: "projection", label: "Projection", tip: "Projection", group: "patterns", glyph: "⤳" },
  { id: "measure", label: "Measure", tip: "Measure", group: "measure", glyph: "📏" },
  { id: "zoom", label: "Zoom", tip: "Zoom In · Shift+click Zoom Out", group: "measure", glyph: "🔎" },
  {
    id: "tweetPin",
    label: "Tweet pin",
    tip: "Paste X/Twitter URL → pin at tweet time",
    group: "annotation",
    glyph: "𝕏",
  },
];

export const LEFT_RAIL_PRIMARY: DrawToolId[] = [
  "cursor",
  "trend",
  "horz",
  "fibRetrace",
  "pitchfork",
  "parallel",
  "rect",
  "text",
  "tweetPin",
  "icon",
  "measure",
  "zoom",
];

export const LEFT_RAIL_OPTIONS: DrawToolId[] = [
  "magnetWeak",
  "stay",
  "lock",
  "hide",
  "remove",
];
