import fs from "node:fs";

const path = "src/hooks/useDeskState.ts";
let c = fs.readFileSync(path, "utf8");

// 1) Deduplicate imports — keep one block
c = c.replace(
  /import \{ loadDeskChromePrefs, saveDeskChromePrefs \} from "\.\.\/lib\/deskChromePrefs";\r?\nimport \{ loadSymbolRecent, pushSymbolRecent \} from "\.\.\/lib\/symbolRecent";\r?\nimport \{\r?\n  loadToolFavorites,\r?\n  saveToolFavorites,\r?\n  toggleToolFavorite,\r?\n\} from "\.\.\/lib\/toolFavorites";\r?\nimport type \{ ChartTimeZoneId \} from "\.\.\/lib\/chartLocalization";\r?\nimport \{\r?\n  type ChartTimezone,\r?\n  loadChartTimezone,\r?\n  loadStayInDrawing,\r?\n  saveChartTimezone,\r?\n  saveStayInDrawing,\r?\n\} from "\.\.\/lib\/deskPrefs";\r?\nimport \{ pushSymbolRecent \} from "\.\.\/lib\/symbolRecent";\r?\nimport \{ loadToolFavorites, toggleToolFavorite \} from "\.\.\/lib\/toolFavorites";\r?\n/,
  `import { loadDeskChromePrefs, saveDeskChromePrefs } from "../lib/deskChromePrefs";
import { loadSymbolRecent, pushSymbolRecent } from "../lib/symbolRecent";
import {
  loadToolFavorites,
  saveToolFavorites,
  toggleToolFavorite,
} from "../lib/toolFavorites";
import {
  type ChartTimezone,
  loadChartTimezone,
  loadStayInDrawing,
  saveChartTimezone,
  saveStayInDrawing,
} from "../lib/deskPrefs";
`,
);

// 2) Replace stay state + broken wrappers with coherent state
const stayBlockRe =
  /const \[stayInDrawing, setStayInDrawing\] = useState\(\(\) => \{[\s\S]*?\}\);\r?\n  useEffect\(\(\) => \{[\s\S]*?\}, \[stayInDrawing\]\);\r?\n  const \[lockDrawings, setLockDrawings\] = useState\(false\);/;

const stayClean = `const [stayInDrawing, setStayInDrawingState] = useState(() => loadStayInDrawing());
  const [chartTimezone, setChartTimezoneState] = useState<ChartTimezone>(() => loadChartTimezone());
  const [favoriteTools, setFavoriteTools] = useState<DrawToolId[]>(() => loadToolFavorites());
  const [compareDualAxis, setCompareDualAxis] = useState(false);
  const [symbolRecent, setSymbolRecent] = useState(() => loadSymbolRecent());
  const [lockDrawings, setLockDrawings] = useState(false);`;

if (!stayBlockRe.test(c)) {
  console.error("stay block not matched");
} else {
  c = c.replace(stayBlockRe, stayClean);
  console.log("stay/tz/favorites state ok");
}

// 3) Fix wrappers to use *State setters
c = c.replace(
  /const setStayInDrawing = useCallback\(\(next: boolean \| \(\(v: boolean\) => boolean\)\) => \{\r?\n    setStayInDrawingState\(\(prev\) => \{\r?\n      const value = typeof next === "function" \? next\(prev\) : next;\r?\n      saveStayInDrawing\(value\);\r?\n      return value;\r?\n    \}\);\r?\n  \}, \[\]\);\r?\n\r?\n  const setChartTimezone = useCallback\(\(tz: ChartTimezone\) => \{\r?\n    setChartTimezoneState\(tz\);\r?\n    saveChartTimezone\(tz\);\r?\n  \}, \[\]\);\r?\n\r?\n  const toggleFavoriteTool = useCallback\(\(id: DrawToolId\) => \{\r?\n    setFavoriteTools\(\(cur\) => toggleToolFavorite\(id, cur\)\);\r?\n  \}, \[\]\);\r?\n\r?\n  useEffect\(\(\) => \{\r?\n    saveStayInDrawing\(stayInDrawing\);\r?\n  \}, \[stayInDrawing\]\);/,
  `const setStayInDrawing = useCallback((next: boolean | ((v: boolean) => boolean)) => {
    setStayInDrawingState((prev: boolean) => {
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
    setFavoriteTools((cur: DrawToolId[]) => toggleToolFavorite(id, cur));
  }, []);

  const favoriteTool = useCallback(
    (id: DrawToolId) => toggleFavoriteTool(id),
    [toggleFavoriteTool],
  );

  const rememberSymbol = useCallback((sym: string) => {
    setSymbolRecent(pushSymbolRecent(sym));
  }, []);

  useEffect(() => {
    saveStayInDrawing(stayInDrawing);
  }, [stayInDrawing]);`,
);

// 4) Alias names expected by return object
if (!c.includes("const chartTimeZone = chartTimezone")) {
  c = c.replace(
    "const applyDrawingTemplate = useCallback",
    `const chartTimeZone = chartTimezone;
  const setChartTimeZone = setChartTimezone;
  const showHotkeyHelp = showHotkeyCheatSheet;
  const setShowHotkeyHelp = setShowHotkeyCheatSheet;
  const toolFavorites = favoriteTools;
  const setToolFavorites = useCallback((ids: DrawToolId[]) => {
    setFavoriteTools(saveToolFavorites(ids));
  }, []);

  const applyDrawingTemplate = useCallback`,
  );
  console.log("aliases ok");
}

// 5) chromePrefs used — mark used via void if save effect exists
if (c.includes("const chromePrefs = useMemo") && c.includes("saveDeskChromePrefs")) {
  // ensure chromePrefs seeds stay if needed — already have loadStayInDrawing
  c = c.replace(
    "const chromePrefs = useMemo(() => loadDeskChromePrefs(), []);",
    "const chromePrefs = useMemo(() => loadDeskChromePrefs(), []);\n  void chromePrefs;",
  );
}

fs.writeFileSync(path, c);
console.log("wrote", path, c.length);

// alert sound helper
const asp = "src/lib/alertSoundPrefs.ts";
let a = fs.readFileSync(asp, "utf8");
if (!a.includes("resolveAlertSoundUrl")) {
  a += `
export function resolveAlertSoundUrl(prefs?: AlertSoundPrefs): string {
  const p = prefs ?? loadAlertSoundPrefs();
  return p.customUrl && p.customUrl.length > 0 ? p.customUrl : "/sounds/alert.wav";
}
`;
  fs.writeFileSync(asp, a);
  console.log("resolveAlertSoundUrl");
}
