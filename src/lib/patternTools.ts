export type PatternToolId =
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
  | "cyclicLines";

type PatternSpec = {
  count: number;
  labels: string[];
  name: string;
};

const PATTERN_SPECS: Record<PatternToolId, PatternSpec> = {
  abcdPattern: { count: 4, labels: ["A", "B", "C", "D"], name: "ABCD Pattern" },
  xabcdPattern: { count: 5, labels: ["X", "A", "B", "C", "D"], name: "XABCD Pattern" },
  cypherPattern: { count: 5, labels: ["X", "A", "B", "C", "D"], name: "Cypher Pattern" },
  threeDrives: {
    count: 7,
    labels: ["1", "2", "3", "4", "5", "6", "7"],
    name: "Three Drives",
  },
  headShoulders: {
    // TV-style 7-point guide: start → LS → neck → head → neck → RS → end
    count: 7,
    labels: ["1", "LS", "N1", "H", "N2", "RS", "7"],
    name: "Head and Shoulders",
  },
  elliottImpulse: {
    count: 5,
    labels: ["1", "2", "3", "4", "5"],
    name: "Elliott Impulse (12345)",
  },
  elliottCorrection: {
    count: 3,
    labels: ["A", "B", "C"],
    name: "Elliott Correction (ABC)",
  },
  elliottTriangle: {
    count: 5,
    labels: ["A", "B", "C", "D", "E"],
    name: "Elliott Triangle (ABCDE)",
  },
  elliottDoubleCombo: {
    count: 3,
    labels: ["W", "X", "Y"],
    name: "Elliott Double Combo (WXY)",
  },
  elliottTripleCombo: {
    count: 5,
    labels: ["W", "X", "Y", "X", "Z"],
    name: "Elliott Triple Combo (WXYXZ)",
  },
  timeCycles: {
    count: 2,
    labels: ["0", "T"],
    name: "Time Cycles",
  },
  cyclicLines: {
    count: 2,
    labels: ["0", "ΔP"],
    name: "Cyclic Lines",
  },
};

const PREFIX = "lena-pattern:";

export function isPatternDrawTool(tool: string): tool is PatternToolId {
  return Object.prototype.hasOwnProperty.call(PATTERN_SPECS, tool);
}

export function patternSpecForTool(tool: string): PatternSpec | null {
  if (!isPatternDrawTool(tool)) return null;
  return PATTERN_SPECS[tool];
}

export function encodePatternDrawingText(tool: PatternToolId): string {
  return `${PREFIX}${tool}`;
}

export function parsePatternDrawingText(
  text?: string,
): (PatternSpec & { tool: PatternToolId }) | null {
  if (!text?.startsWith(PREFIX)) return null;
  const tool = text.slice(PREFIX.length);
  if (!isPatternDrawTool(tool)) return null;
  return { tool, ...PATTERN_SPECS[tool] };
}