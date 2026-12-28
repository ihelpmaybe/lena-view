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
  | "fibCircles"
  | "fibSpiral"
  | "fibWedge"
  | "fibSpeedArcs"
  | "fibSpeed"
  | "fibTimezone"
  | "fibTrendTime"
  | "gannBox"
  | "gannFan"
  | "gannSquare"
  | "pitchfork"
  | "pitchfan"
  | "schiff"
  | "modifiedSchiff"
  | "insidePitchfork"
  | "parallel"
  | "regres"
  | "disjoint"
  | "flatTop"
  | "rect"
  | "rotatedRect"
  | "ellipse"
  | "circle"
  | "triangle"
  | "trianglePattern"
  | "gannSquareFixed"
  | "arrowMarkLeft"
  | "arrowMarkRight"
  | "polyline"
  | "path"
  | "brush"
  | "highlighter"
  | "sineLine"
  | "sector"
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
  | "abcdPattern"
  | "xabcdPattern"
  | "cypherPattern"
  | "threeDrives"
  | "headShoulders"
  | "elliottImpulse"
  | "elliottCorrection"
  | "elliottTriangle"
  | "elliottDoubleCombo"
  | "elliottTripleCombo"
  | "timeCycles"
  | "cyclicLines"
  | "measure"
  | "fixedRangeVp"
  | "anchoredVp"
  | "anchoredVwap"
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
  { id: "fibCircles", label: "Fib Circles", tip: "Fibonacci Circles", group: "fib", glyph: "◎𝔽" },
  { id: "fibSpiral", label: "Fib Spiral", tip: "Fibonacci Spiral", group: "fib", glyph: "◎↻" },
  { id: "fibWedge", label: "Fib Wedge", tip: "Fibonacci Wedge", group: "fib", glyph: "◎⋀" },
  {
    id: "fibSpeedArcs",
    label: "Fib Speed Arcs",
    tip: "Fib Speed Resistance Arcs",
    group: "fib",
    glyph: "◎⌒",
  },
  { id: "fibSpeed", label: "Fib Speed Fan", tip: "Fib Speed Resistance Fan", group: "fib", glyph: "𝐹ƒ" },
  { id: "fibTimezone", label: "Fib Time Zone", tip: "Fib Time Zone", group: "fib", glyph: "𝐹𝑡" },
  {
    id: "fibTrendTime",
    label: "Trend-Based Fib Time",
    tip: "Trend-Based Fib Time zones",
    group: "fib",
    glyph: "𝐹𝑡↗",
  },
  { id: "gannBox", label: "Gann Box", tip: "Gann Box", group: "gann", glyph: "▣" },
  { id: "gannFan", label: "Gann Fan", tip: "Gann Fan", group: "gann", glyph: "⌬" },
  { id: "gannSquare", label: "Gann Square", tip: "Gann Square", group: "gann", glyph: "▢" },
  { id: "pitchfork", label: "Pitchfork", tip: "Andrews Pitchfork", group: "pitchfork", glyph: "⋔" },
  { id: "pitchfan", label: "Pitchfan", tip: "Pitchfan", group: "pitchfork", glyph: "⋔ƒ" },
  { id: "schiff", label: "Schiff Pitchfork", tip: "Schiff Pitchfork", group: "pitchfork", glyph: "⋔ₛ" },
  { id: "modifiedSchiff", label: "Modified Schiff", tip: "Modified Schiff Pitchfork", group: "pitchfork", glyph: "⋔ₘ" },
  { id: "insidePitchfork", label: "Inside Pitchfork", tip: "Inside Pitchfork", group: "pitchfork", glyph: "⋔ᵢ" },
  { id: "parallel", label: "Parallel Channel", tip: "Parallel Channel", group: "shapes", glyph: "☰" },
  { id: "regres", label: "Regression Trend", tip: "Regression Trend", group: "shapes", glyph: "≈" },
  { id: "disjoint", label: "Disjoint Channel", tip: "Disjoint Channel", group: "shapes", glyph: "⫽" },
  { id: "flatTop", label: "Flat Top/Bottom", tip: "Flat Top/Bottom channel", group: "shapes", glyph: "⊤⊥" },
  { id: "rect", label: "Rectangle", tip: "Rectangle", group: "shapes", glyph: "▭" },
  { id: "rotatedRect", label: "Rotated Rectangle", tip: "Rotated Rectangle", group: "shapes", glyph: "▱" },
  { id: "ellipse", label: "Ellipse", tip: "Ellipse", group: "shapes", glyph: "◯" },
  { id: "circle", label: "Circle", tip: "Circle from center and radius", group: "shapes", glyph: "○" },
  { id: "trianglePattern", label: "Triangle Pattern", tip: "Triangle Pattern", group: "patterns", glyph: "◁" },
  { id: "gannSquareFixed", label: "Gann Square Fixed", tip: "Gann Square fixed to price and time", group: "gann", glyph: "▣" },
  { id: "triangle", label: "Triangle", tip: "Triangle", group: "shapes", glyph: "△" },
  { id: "polyline", label: "Polyline", tip: "Polyline", group: "shapes", glyph: "↯" },
  { id: "path", label: "Path", tip: "Path", group: "shapes", glyph: "⟳" },
  { id: "brush", label: "Brush", tip: "Freehand brush", group: "shapes", glyph: "🖌" },
  { id: "highlighter", label: "Highlighter", tip: "Highlighter overlay", group: "shapes", glyph: "🖍" },
  { id: "sineLine", label: "Sine Line", tip: "Sine wave between anchors", group: "patterns", glyph: "∿" },
  { id: "sector", label: "Sector", tip: "Pie sector measure", group: "measure", glyph: "◔" },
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
  { id: "arrowMarkLeft", label: "Arrow Mark Left", tip: "Arrow Mark Left", group: "annotation", glyph: "←" },
  { id: "arrowMarkRight", label: "Arrow Mark Right", tip: "Arrow Mark Right", group: "annotation", glyph: "→" },
  { id: "flag", label: "Flag Mark", tip: "Flag Mark", group: "annotation", glyph: "🚩" },
  { id: "longPosition", label: "Long Position", tip: "Long Position", group: "patterns", glyph: "L" },
  { id: "shortPosition", label: "Short Position", tip: "Short Position", group: "patterns", glyph: "S" },
  { id: "forecast", label: "Forecast", tip: "Forecast", group: "patterns", glyph: "📈" },
  { id: "barsPattern", label: "Bars Pattern", tip: "Bars Pattern", group: "patterns", glyph: "▥" },
  { id: "ghostFeed", label: "Ghost Feed", tip: "Ghost Feed", group: "patterns", glyph: "👻" },
  { id: "projection", label: "Projection", tip: "Projection", group: "patterns", glyph: "⤳" },
  { id: "abcdPattern", label: "ABCD", tip: "ABCD Pattern", group: "patterns", glyph: "ABCD" },
  { id: "xabcdPattern", label: "XABCD", tip: "XABCD Pattern", group: "patterns", glyph: "XAB" },
  { id: "cypherPattern", label: "Cypher", tip: "Cypher Pattern", group: "patterns", glyph: "Cy" },
  { id: "threeDrives", label: "3 Drives", tip: "Three Drives", group: "patterns", glyph: "3D" },
  {
    id: "headShoulders",
    label: "H&S",
    tip: "Head and Shoulders",
    group: "patterns",
    glyph: "H&S",
  },
  {
    id: "elliottImpulse",
    label: "Elliott 12345",
    tip: "Elliott Impulse (12345)",
    group: "patterns",
    glyph: "E1–5",
  },
  {
    id: "elliottCorrection",
    label: "Elliott ABC",
    tip: "Elliott Correction (ABC)",
    group: "patterns",
    glyph: "EABC",
  },
  {
    id: "elliottTriangle",
    label: "Elliott △",
    tip: "Elliott Triangle (ABCDE)",
    group: "patterns",
    glyph: "E△",
  },
  {
    id: "elliottDoubleCombo",
    label: "Elliott WXY",
    tip: "Elliott Double Combo (WXY)",
    group: "patterns",
    glyph: "WXY",
  },
  {
    id: "elliottTripleCombo",
    label: "Elliott WXYXZ",
    tip: "Elliott Triple Combo (WXYXZ)",
    group: "patterns",
    glyph: "WXZ",
  },
  {
    id: "timeCycles",
    label: "Time Cycles",
    tip: "Time Cycles",
    group: "patterns",
    glyph: "⧖",
  },
  {
    id: "cyclicLines",
    label: "Cyclic Lines",
    tip: "Cyclic Lines — repeating horizontal rails",
    group: "patterns",
    glyph: "≡",
  },
  { id: "measure", label: "Measure", tip: "Measure", group: "measure", glyph: "📏" },
  {
    id: "fixedRangeVp",
    label: "Fixed Range VP",
    tip: "Fixed Range Volume Profile",
    group: "measure",
    glyph: "VP▭",
  },
  {
    id: "anchoredVp",
    label: "Anchored VP",
    tip: "Anchored Volume Profile",
    group: "measure",
    glyph: "VP⚓",
  },
  { id: "anchoredVwap", label: "Anchored VWAP", tip: "Anchored VWAP — click anchor bar", group: "measure", glyph: "VWAP" },
  { id: "zoom", label: "Zoom", tip: "Zoom In · Shift+click Zoom Out", group: "measure", glyph: "🔎" },
  {
    id: "tweetPin",
    label: "Tweet pin",
    tip: "Paste X/Twitter URL → pin at tweet time",
    group: "annotation",
    glyph: "𝕏",
  },
  { id: "emoji", label: "Emoji", tip: "Emoji marker (local set)", group: "annotation", glyph: "😀" },
  { id: "sticker", label: "Sticker", tip: "Sticker marker (local set)", group: "annotation", glyph: "⭐" },
  { id: "icon", label: "Icon", tip: "SVG icon marker (local set)", group: "annotation", glyph: "★" },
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
