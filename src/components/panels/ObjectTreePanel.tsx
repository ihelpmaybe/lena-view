import type { DeskState } from "../../hooks/useDeskState";

type Props = { desk: DeskState };

export function ObjectTreePanel({ desk }: Props) {
  return (
    <div className="object-tree">
      <div className="watch-head">
        <span>Sources & drawings</span>
        <button type="button" className="hdr-btn" onClick={() => desk.clearDrawings()}>
          Clear
        </button>
      </div>
      <div className="tree-group">
        <div className="tree-label">{desk.symbol.symbol}</div>
        {desk.indicators.map((ind) => (
          <div key={ind.id} className={`tree-row${ind.visible === false ? " dim" : ""}`}>
            <button
              type="button"
              className="tree-eye"
              title={ind.visible === false ? "Show" : "Hide"}
              onClick={() => desk.toggleIndicatorVisible(ind.id)}
            >
              {ind.visible === false ? "○" : "●"}
            </button>
            <span>{ind.name}</span>
            <button type="button" title="Remove" onClick={() => desk.removeIndicator(ind.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
      <div className="tree-group">
        <div className="tree-label">Drawings ({desk.drawings.length})</div>
        {!desk.drawings.length && (
          <div className="tree-empty">No drawings on this chart</div>
        )}
        {desk.drawings.map((d) => (
          <div
            key={d.id}
            className={`tree-row${desk.selectedDrawing === d.id ? " active" : ""}`}
            onClick={() => desk.setSelectedDrawing(d.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter") desk.setSelectedDrawing(d.id);
              if (e.key === "Delete") desk.removeDrawing(d.id);
            }}
            role="button"
            tabIndex={0}
          >
            <span>
              {d.kind}
              {d.text ? ` · ${d.text}` : ""} @ {d.a.price.toPrecision(4)}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                desk.removeDrawing(d.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
