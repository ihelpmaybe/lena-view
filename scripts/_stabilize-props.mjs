/**
 * Wire drawing properties + go-to-date desk gaps left mid-swarm.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function patch(rel, fn) {
  const p = path.join(root, rel);
  const before = fs.readFileSync(p, "utf8");
  const after = fn(before);
  if (after !== before) {
    fs.writeFileSync(p, after);
    console.log("patched", rel);
  } else console.log("ok", rel);
}

patch("src/chart/types.ts", (src) => {
  if (/strokeWidth\?:/.test(src)) return src;
  return src.replace(
    /locked\?: boolean;\n\};/,
    `locked?: boolean;
  /** Stroke width in px (drawing properties). */
  strokeWidth?: number;
  /** Stroke dash style. */
  lineStyle?: "solid" | "dashed" | "dotted";
  /** Extend trend/ray through left edge. */
  extendLeft?: boolean;
  /** Extend trend/ray through right edge. */
  extendRight?: boolean;
};`,
  );
});

patch("src/hooks/useDeskState.ts", (src) => {
  let s = src;
  if (!/showGoToDate/.test(s)) {
    s = s.replace(
      /const \[showToolsCatalog, setShowToolsCatalog\] = useState\(false\);/,
      `const [showToolsCatalog, setShowToolsCatalog] = useState(false);
  const [showGoToDate, setShowGoToDate] = useState(false);`,
    );
  }
  if (!/updateDrawing/.test(s)) {
    s = s.replace(
      /const replaceDrawings = useCallback\(/,
      `const updateDrawing = useCallback(
    (id: string, patch: Partial<Drawing>) => {
      commitDrawings((current) =>
        current.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      );
    },
    [commitDrawings],
  );

  const replaceDrawings = useCallback(`,
    );
  }
  // Export in return near selectedDrawing / showToolsCatalog
  if (!/updateDrawing,/.test(s.match(/return \{[\s\S]*?\n\s*\};/)?.[0] ?? "")) {
    s = s.replace(/(\n\s*replaceDrawings,)/, `$1\n    updateDrawing,`);
  }
  if (!/showGoToDate,/.test(s.match(/return \{[\s\S]*?\n\s*\};/)?.[0] ?? "")) {
    s = s.replace(
      /(\n\s*showToolsCatalog,\n\s*setShowToolsCatalog,)/,
      `$1\n    showGoToDate,\n    setShowGoToDate,`,
    );
  }
  return s;
});

console.log("stabilize-props done");
