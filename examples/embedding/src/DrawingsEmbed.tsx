import { useState } from "react";
import { LenaChart, type Drawing } from "lena-view/chart";
import { bars, chartDefaults } from "./common";

function initialDrawings(): Drawing[] {
  const last = bars[bars.length - 1];
  return [
    {
      id: "example-support",
      kind: "horz",
      a: { time: last.time, price: last.close },
      b: { time: last.time, price: last.close },
      color: "#f0b90b",
      strokeWidth: 1,
    },
  ];
}

export function DrawingsEmbed() {
  const [drawings, setDrawings] = useState<Drawing[]>(initialDrawings);
  const [selected, setSelected] = useState<string | null>(null);
  const [tool, setTool] = useState<"cursor" | "horz" | "trend">("cursor");

  return (
    <>
      <div className="controls">
        <label>
          Drawing tool{" "}
          <select value={tool} onChange={(e) => setTool(e.target.value as typeof tool)}>
            <option value="cursor">Cursor</option>
            <option value="horz">Horizontal line</option>
            <option value="trend">Trend line</option>
          </select>
        </label>
        <button type="button" onClick={() => { setDrawings([]); setSelected(null); }}>Clear drawings</button>
        <button type="button" onClick={() => { setDrawings(initialDrawings()); setSelected(null); }}>Reset drawings</button>
        <span role="status">{drawings.length} drawing{drawings.length === 1 ? "" : "s"}</span>
      </div>
      <div className="chart">
        <LenaChart
          {...chartDefaults}
          drawings={drawings}
          selectedDrawingId={selected}
          tool={tool}
          onToolChange={(next) => {
            if (next === "cursor" || next === "horz" || next === "trend") setTool(next);
          }}
          onAddDrawing={(drawing) => setDrawings((current) => [...current, drawing])}
          onReplaceDrawings={(next) => setDrawings(next)}
          onSelectDrawing={setSelected}
          onRemoveDrawing={(id) => setDrawings((current) => current.filter((d) => d.id !== id))}
          onClearDrawings={() => setDrawings([])}
        />
      </div>
    </>
  );
}
