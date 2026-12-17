import type { MouseEvent as ReactMouseEvent } from "react";
import type { IChartApi } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import type { ProfileBin, VolumeProfileMode } from "../lib/volumeProfile";
import { ContextMenu } from "./ContextMenu";
import { DrawingLayer } from "./DrawingLayer";
import { PriceScaleDock } from "./PriceScaleDock";
import { ReplayScrubber } from "./ReplayScrubber";
import { SessionGapBands } from "./SessionGapBands";
import { TimeRangeBar } from "./TimeRangeBar";
import { VolumeProfileBucketPane } from "./VolumeProfileBucketPane";
import { VolumeProfileHistogramOverlay } from "./VolumeProfileHistogramOverlay";
import { VolumeProfileDrawingOverlays } from "./volumeProfileDrawings";
import type { MainSeries } from "./rebuildSeries";
import type { DraftScreenState } from "./lenaChartTypes";
import { buildChartContextMenuItems } from "./lenaChartHints";
import { resolveMenuVolumeProfileRightX } from "./lenaChartVolumeProfile";
import type { Drawing, LenaChartProps } from "./types";

type OverlaysProps = {
  props: LenaChartProps;
  chart: IChartApi | null;
  series: MainSeries | null;
  displayBars: Bar[];
  viewTick: number;
  range: string;
  crosshair: boolean;
  lastPriceLine: boolean;
  sessionBreaks: boolean;
  volumeProfileMode: VolumeProfileMode;
  vpFromTime: number | undefined;
  vpToTime: number | undefined;
  vpBins: ProfileBin[];
  visibleDrawings: Drawing[];
  overlayDrawings: Drawing[];
  bucketPaneBins: ProfileBin[];
  draftScreen: DraftScreenState | null;
  placing: boolean;
  ctx: { x: number; y: number } | null;
  onApplyRange: (key: string) => void;
  onCrosshair: (v: boolean) => void;
  onLastPriceLine: (v: boolean) => void;
  onSessionBreaks: (v: boolean) => void;
  onVolumeProfileMode: (mode: VolumeProfileMode) => void;
  onExportProfileBins: () => void;
  onResetScale: () => void;
  onResetView: () => void;
  onStartMoveDrawing: (id: string, client: { x: number; y: number }) => void;
  onContextMenu: (e: ReactMouseEvent) => void;
  onCloseCtx: () => void;
};

/** Chart chrome, volume profile overlays, drawing layer, and context menu. */
export function LenaChartOverlays({
  props,
  chart,
  series,
  displayBars,
  viewTick,
  range,
  crosshair,
  lastPriceLine,
  sessionBreaks,
  volumeProfileMode,
  vpFromTime,
  vpToTime,
  vpBins,
  visibleDrawings,
  overlayDrawings,
  bucketPaneBins,
  draftScreen,
  placing,
  ctx,
  onApplyRange,
  onCrosshair,
  onLastPriceLine,
  onSessionBreaks,
  onVolumeProfileMode,
  onExportProfileBins,
  onResetScale,
  onResetView,
  onStartMoveDrawing,
  onContextMenu,
  onCloseCtx,
}: OverlaysProps) {
  return (
    <>
      <SessionGapBands
        chart={chart}
        series={series}
        sourceBars={props.bars}
        displayBars={displayBars}
        interval={props.interval}
        enabled={sessionBreaks}
        version={viewTick}
      />

      <TimeRangeBar active={range} onPick={onApplyRange} />

      <ReplayScrubber
        enabled={Boolean(props.replay?.enabled)}
        cursor={props.replay?.cursor ?? 0}
        barCount={props.replay?.barCount ?? 0}
        onScrub={(i) => props.replay?.onScrub(i)}
      />

      <PriceScaleDock
        logScale={props.logScale}
        pctScale={props.pctScale}
        invertScale={props.invertScale}
        autoScale={props.autoScale}
        crosshair={crosshair}
        lastPriceLine={lastPriceLine}
        sessionBreaks={sessionBreaks}
        sessionVolumeProfile={volumeProfileMode === "session"}
        volumeProfileMode={volumeProfileMode}
        onLogScale={(v) => props.onLogScale?.(v)}
        onPctScale={(v) => props.onPctScale?.(v)}
        onInvertScale={(v) => props.onInvertScale?.(v)}
        onAutoScale={(v) => props.onAutoScale?.(v)}
        onCrosshair={onCrosshair}
        onLastPriceLine={onLastPriceLine}
        onSessionBreaks={onSessionBreaks}
        onSessionVolumeProfile={(on) => onVolumeProfileMode(on ? "session" : "off")}
        onVolumeProfileMode={onVolumeProfileMode}
        onExportProfileBins={onExportProfileBins}
        onReset={onResetScale}
      />

      <VolumeProfileHistogramOverlay
        chart={chart}
        series={series}
        bins={vpBins}
        enabled={volumeProfileMode !== "off"}
        version={viewTick}
        anchorRightX={resolveMenuVolumeProfileRightX(chart, volumeProfileMode, vpFromTime, vpToTime)}
        className="session-vp"
      />

      <VolumeProfileDrawingOverlays
        chart={chart}
        series={series}
        drawings={props.hideDrawings ? [] : visibleDrawings}
        bars={displayBars}
        version={viewTick}
      />

      <VolumeProfileBucketPane bins={bucketPaneBins} visible={bucketPaneBins.length > 0} />

      <DrawingLayer
        chart={chart}
        series={series}
        bars={displayBars}
        drawings={overlayDrawings}
        draft={draftScreen}
        selectedId={props.selectedDrawingId ?? null}
        lockDrawings={props.lockDrawings}
        placing={placing}
        version={viewTick + overlayDrawings.length}
        onSelect={(id) => props.onSelectDrawing?.(id)}
        onStartMove={onStartMoveDrawing}
        onContextMenu={onContextMenu}
      />

      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          items={buildChartContextMenuItems(props, onResetView)}
          onClose={onCloseCtx}
        />
      )}
    </>
  );
}
