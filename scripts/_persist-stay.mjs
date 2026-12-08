import fs from "node:fs";

const p = "src/hooks/useDeskState.ts";
let c = fs.readFileSync(p, "utf8");

if (!c.includes("lena-view.stay-in-drawing.v1")) {
  const old = `const [stayInDrawing, setStayInDrawing] = useState(false);`;
  const neu = `const [stayInDrawing, setStayInDrawing] = useState(() => {
    if (typeof localStorage === "undefined") return false;
    try {
      return localStorage.getItem("lena-view.stay-in-drawing.v1") === "1";
    } catch {
      return false;
    }
  });`;
  if (!c.includes(old)) {
    console.error("stay state not found");
    process.exit(1);
  }
  c = c.replace(old, neu);

  // Persist when stayInDrawing changes — insert after propsRef/state block near return is hard.
  // Prefer wrapping setStayInDrawing.
  if (!c.includes("persistStayInDrawing")) {
    const hook = `
  const persistStayInDrawing = useCallback((v: boolean | ((prev: boolean) => boolean)) => {
    setStayInDrawing((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem("lena-view.stay-in-drawing.v1", next ? "1" : "0");
        }
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
`;
    c = c.replace(
      "const [stayInDrawing, setStayInDrawing] = useState(() => {",
      `${hook}\n  const [stayInDrawing, setStayInDrawing] = useState(() => {`,
    );
    // That's wrong order - persist after useState. Fix differently.
  }
  fs.writeFileSync(p, c);
  console.log("partial write — need clean approach");
} else {
  console.log("already persisted");
}
