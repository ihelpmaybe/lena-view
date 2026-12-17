import type { Drawing } from "../../chart/types";
import type { DeskState } from "../../hooks/useDeskState";
import {
  clampPositionR,
  encodePositionMeta,
  parsePositionMeta,
  POSITION_R_MAX,
  POSITION_R_MIN,
} from "../../lib/positionTools";
import {
  clampStrokeOpacity,
  clampStrokeWidth,
  encodeFreehandStroke,
  parseFreehandStroke,
} from "../../lib/freehandStroke";

type Props = {
  desk: DeskState;
  selected: Drawing;
  locked: boolean;
};

/** Kind-specific controls (position R-multiple and highlight stroke) for the selected drawing. */
export function ObjectTreeDrawingExtras({ desk, selected, locked }: Props) {
  if (selected.kind === "long" || selected.kind === "short") {
    return (
      <div className="tree-group">
        <div className="tree-label">Risk / reward</div>
        <label className="tree-row" style={{ gap: 8 }}>
          <span className="tree-drawing-label">R multiple</span>
          <input
            type="number"
            className="tree-filter"
            style={{ width: 72 }}
            min={POSITION_R_MIN}
            max={POSITION_R_MAX}
            step={0.25}
            disabled={locked}
            value={parsePositionMeta(selected.text).r}
            aria-label="Position R multiple"
            onChange={(e) => {
              if (locked) return;
              const raw = e.target.value.trim();
              if (!raw) return;
              const val = Number(raw);
              if (!Number.isFinite(val)) return;
              const meta = parsePositionMeta(selected.text);
              desk.updateDrawing(selected.id, {
                text: encodePositionMeta({ ...meta, r: clampPositionR(val) }),
              });
            }}
          />
        </label>
      </div>
    );
  }

  if (selected.kind === "highlight") {
    const stroke = parseFreehandStroke(selected.text);
    const patch = (width: number, opacity: number) => {
      if (locked) return;
      desk.updateDrawing(selected.id, {
        text: encodeFreehandStroke({ kind: stroke.kind, width, opacity }),
      });
    };
    return (
      <div className="tree-group">
        <div className="tree-label">Stroke</div>
        <label className="tree-row" style={{ gap: 8 }}>
          <span className="tree-drawing-label">Width</span>
          <input
            type="number"
            className="tree-filter"
            style={{ width: 72 }}
            min={1}
            max={48}
            step={0.5}
            disabled={locked}
            value={stroke.width}
            aria-label="Brush stroke width"
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (!raw) return;
              const val = Number(raw);
              if (!Number.isFinite(val)) return;
              patch(clampStrokeWidth(val), stroke.opacity);
            }}
          />
        </label>
        <label className="tree-row" style={{ gap: 8 }}>
          <span className="tree-drawing-label">Opacity</span>
          <input
            type="number"
            className="tree-filter"
            style={{ width: 72 }}
            min={0.05}
            max={1}
            step={0.05}
            disabled={locked}
            value={stroke.opacity}
            aria-label="Brush stroke opacity"
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (!raw) return;
              const val = Number(raw);
              if (!Number.isFinite(val)) return;
              patch(stroke.width, clampStrokeOpacity(val));
            }}
          />
        </label>
      </div>
    );
  }

  return null;
}
