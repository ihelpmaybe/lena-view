import fs from "node:fs";

const deskPath = "src/hooks/useDeskState.ts";
let c = fs.readFileSync(deskPath, "utf8");

// Replace broken stay + orphan callbacks with a clean block
const broken = `  const [stayInDrawing, setStayInDrawing] = useState(() => {
    if (typeof localStorage === "undefined") return false;
    try {
      return localStorage.getItem("lena-view.stay-in-drawing.v1") === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem("lena-view.stay-in-drawing.v1", stayInDrawing ? "1" : "0");
      }
    } catch {
      /* ignore quota / private mode */
    }
  }, [stayInDrawing]);
  const [lockDrawings, setLockDrawings] = useState(false);`;

const cleanStay = `  const [stayInDrawing, setStayInDrawingState] = useState(() => loadStayInDrawing());
  const [chartTimezone, setChartTimezoneState] = useState<ChartTimezone>(() => loadChartTimezone());
  const [favoriteTools, setFavoriteTools] = useState<DrawToolId[]>(() => loadToolFavorites());
  const [lockDrawings, setLockDrawings] = useState(false);`;

if (c.includes(broken)) {
  c = c.replace(broken, cleanStay);
  console.log("replaced stay block");
} else if (!c.includes("setStayInDrawingState")) {
  console.log("stay block shape unexpected — trying loose replace");
}

// Remove duplicate broken wrappers if state names wrong
const orphan = `  const setStayInDrawing = useCallback((next: boolean | ((v: boolean) => boolean)) => {
    setStayInDrawingState((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      saveStayInDrawing(value);
      return value;
    });
  }, []);

  const setChartTimezone = useCallback((tz: ChartTimezone) => {
    setChartTimezoneState(tz);
    saveChartTimezone(tz);
  }, []);

  const toggleFavoriteTool = useCallback((id: DrawToolId) => {
    setFavoriteTools((cur) => toggleToolFavorite(id, cur));
  }, []);

  useEffect(() => {
    saveStayInDrawing(stayInDrawing);
  }, [stayInDrawing]);
`;

if (!c.includes("setStayInDrawingState((prev)")) {
  // ensure wrappers exist after replay state
  if (!c.includes("const setStayInDrawing = useCallback")) {
    c = c.replace(
      "const [replay, setReplay] = useState<ReplayState>(DEFAULT_REPLAY);\n",
      `const [replay, setReplay] = useState<ReplayState>(DEFAULT_REPLAY);\n\n${orphan}`,
    );
    console.log("inserted wrappers");
  }
} else {
  // already has wrappers; ensure we didn't leave duplicate setStayInDrawing from useState
  console.log("wrappers present");
}

// Export hotkey + timezone + favorites if missing
if (!c.includes("showHotkeyCheatSheet,")) {
  c = c.replace(
    "showToolsCatalog,\n    setShowToolsCatalog,",
    "showToolsCatalog,\n    setShowToolsCatalog,\n    showHotkeyCheatSheet,\n    setShowHotkeyCheatSheet,",
  );
  console.log("exported hotkey flags");
}
if (!c.includes("chartTimezone,")) {
  c = c.replace(
    "stayInDrawing,\n    setStayInDrawing,",
    "stayInDrawing,\n    setStayInDrawing,\n    chartTimezone,\n    setChartTimezone,\n    favoriteTools,\n    toggleFavoriteTool,",
  );
  console.log("exported tz/favorites");
}

// Drop unused setAllDrawingsLocked if never exported — keep if used
fs.writeFileSync(deskPath, c);
console.log("desk written", c.length);

// Hotkey modal
const hot = "src/components/HotkeyCheatSheetModal.tsx";
let h = fs.readFileSync(hot, "utf8");
h = h.replace(
  'import { HOTKEY_CATALOG } from "../lib/hotkeyCatalog";',
  'import { DESK_HOTKEYS } from "../lib/hotkeyCatalog";',
);
h = h.replace("HOTKEY_CATALOG.map", "DESK_HOTKEYS.map");
fs.writeFileSync(hot, h);
console.log("hotkey modal");

// chartLocalization — drop dateFormatter (not in LW types)
const loc = "src/lib/chartLocalization.ts";
let L = fs.readFileSync(loc, "utf8");
L = L.replace(
  /,\s*dateFormatter: \(t: Time\) => \{\s*const sec = timeToUnixSec\(t\);\s*return sec != null \? formatInZone\(sec, tz, "date"\) : "";\s*\},/,
  "",
);
fs.writeFileSync(loc, L);
console.log("localization");
