import type { Drawing } from "../chart/types";
import type { DeskState } from "../hooks/useDeskState";
import { drawingLabel } from "../lib/drawings";

type LineStyle = "solid" | "dashed" | "dotted";

type Props = {
  desk: DeskState;
  drawing: Drawing;
};

const WIDTHS = [1, 1.25, 2, 3, 4] as const;
const STYLES: { id: LineStyle; label: string }[] = [
  { id: "solid", label: "Solid" },
  { id: "dashed", label: "Dashed" },
  { id: "dotted", label: "Dotted" },
];

/** Stroke width / style / extend for the selected drawing. */
export function DrawingPropertiesPanel({ desk, drawing }: Props) {
  const strokeWidth = drawing.strokeWidth ?? 1.25;
  const lineStyle = (drawing.lineStyle ?? "solid") as LineStyle;

  return (
    <div className="draw-props" aria-label="Drawing properties">
      <div className="draw-props-head">
        <strong>{drawingLabel(drawing.kind, drawing.text)}</strong>
        <span className="draw-props-muted">Properties</span>
      </div>
      <label className="draw-props-field">
        <span>Color</span>
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(drawing.color) ? drawing.color : "#2962ff"}
          onChange={(e) => desk.updateDrawing(drawing.id, { color: e.target.value })}
        />
      </label>
      <label className="draw-props-field">
        <span>Stroke</span>
        <select
          value={String(strokeWidth)}
          onChange={(e) => {
            const w = Number(e.target.value);
            if (Number.isFinite(w)) desk.updateDrawing(drawing.id, { strokeWidth: w });
          }}
        >
          {WIDTHS.map((w) => (
            <option key={w} value={w}>
              {w}px
            </option>
          ))}
        </select>
      </label>
      <label className="draw-props-field">
        <span>Style</span>
        <select
          value={lineStyle}
          onChange={(e) =>
            desk.updateDrawing(drawing.id, { lineStyle: e.target.value as LineStyle })
          }
        >
          {STYLES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="draw-props-check">
        <input
          type="checkbox"
          checked={Boolean(drawing.extendLeft)}
          onChange={(e) => desk.updateDrawing(drawing.id, { extendLeft: e.target.checked })}
        />
        Extend left
      </label>
      <label className="draw-props-check">
        <input
          type="checkbox"
          checked={Boolean(drawing.extendRight)}
          onChange={(e) => desk.updateDrawing(drawing.id, { extendRight: e.target.checked })}
        />
        Extend right
      </label>
    </div>
  );
}
