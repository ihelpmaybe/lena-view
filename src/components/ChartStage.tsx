import type { DragEvent } from "react";
import type { WatchItem } from "../data/markets";
import type { DeskState, SymbolPickTarget } from "../hooks/useDeskState";
import {
  isCompareDragEvent,
  readCompareDragSymbol,
} from "../lib/compareDrag";
import { ChartCanvas } from "./ChartCanvas";

type Props = { desk: DeskState };

type PaneProps = {
  desk: DeskState;
  symbol: WatchItem;
  pickTarget: SymbolPickTarget;
  primary?: boolean;
};

function ChartPane({ desk, symbol, pickTarget, primary }: PaneProps) {
  const isMain = primary && pickTarget === "main";
  return (
    <div className="chart-pane">
      <div className="chart-pane-head">
        {isMain ? (
          <span className="chart-pane-title">{symbol.symbol}</span>
        ) : (
          <button
            type="button"
            className="chart-pane-title chart-pane-pick"
            title="Change symbol (same interval)"
            onClick={() => desk.openSymbolSearch(pickTarget)}
          >
            {symbol.symbol}
          </button>
        )}
        <span className="chart-pane-hint">{desk.interval}</span>
      </div>
      <div className="chart-pane-body">
        <ChartCanvas
          desk={desk}
          symbolOverride={isMain ? undefined : symbol}
          paneId={pickTarget}
          primary={isMain}
        />
      </div>
    </div>
  );
}

export function ChartStage({ desk }: Props) {
  const onDragOver = (e: DragEvent) => {
    if (!isCompareDragEvent(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };

  const onDrop = (e: DragEvent) => {
    if (!isCompareDragEvent(e)) return;
    e.preventDefault();
    const sym = readCompareDragSymbol(e.dataTransfer);
    if (sym) desk.addCompareSymbol(sym);
  };

  const stageProps = {
    "data-lena-stage": true,
    onDragOver,
    onDrop,
  };

  if (desk.chartLayout === "dual") {
    return (
      <div className="chart-stage is-dual" {...stageProps}>
        <ChartPane desk={desk} symbol={desk.symbol} pickTarget="main" primary />
        <ChartPane desk={desk} symbol={desk.pane2Symbol} pickTarget="pane2" />
      </div>
    );
  }

  if (desk.chartLayout === "quad") {
    return (
      <div className="chart-stage is-quad" {...stageProps}>
        <ChartPane desk={desk} symbol={desk.symbol} pickTarget="main" primary />
        <ChartPane desk={desk} symbol={desk.pane2Symbol} pickTarget="pane2" />
        <ChartPane desk={desk} symbol={desk.pane3Symbol} pickTarget="pane3" />
        <ChartPane desk={desk} symbol={desk.pane4Symbol} pickTarget="pane4" />
      </div>
    );
  }

  return (
    <div className="chart-stage" {...stageProps}>
      <ChartCanvas desk={desk} paneId="main" primary />
    </div>
  );
}