import type { IChartApi } from "lightweight-charts";
import type { Bar } from "../data/ohlc";
import type { DrawToolId } from "../data/tools";
import { toolToKind } from "./DrawingLayer";
import type { ContextMenuItem } from "./ContextMenu";
import type { Drawing, LenaChartProps } from "./types";
import {
  isArrowOneClickTool,
  isCalloutTool,
  isFreehandDrawTool,
  isOneClickDrawKind,
  isPickDrawTool,
  isTextAnnotationTool,
} from "../lib/drawings";
import { isPatternDrawTool, patternSpecForTool } from "../lib/patternTools";
import {
  encodeChannelVariant,
  encodeFibTimeVariant,
  encodePitchforkVariant,
} from "../lib/channelTools";

export function colorForDrawingKind(
  kind: Drawing["kind"],
  placementColor?: string | null,
): string {
  if (placementColor) return placementColor;
  if (kind === "measure" || kind === "highlight" || kind === "pitchfan") return "#f0b90b";
  if (kind === "long") return "#089981";
  if (kind === "short") return "#f23645";
  if (
    kind === "fib" ||
    kind === "fibExt" ||
    kind === "fibChannel" ||
    kind === "fibCircles" ||
    kind === "fibSpeedArcs" ||
    kind === "fibSpiral" ||
    kind === "fibWedge"
  ) {
    return "#9e9e9e";
  }
  return "#7c4dff";
}

export function variantTextForTool(toolId: string): string | undefined {
  return (
    encodeChannelVariant(toolId) ??
    encodePitchforkVariant(toolId) ??
    encodeFibTimeVariant(toolId)
  );
}

export function initialToolHint(
  tool: DrawToolId,
  drawingMode: boolean,
  isZoom: boolean,
): string {
  if (drawingMode) {
    const kind = toolToKind(tool);
    if (isOneClickDrawKind(kind) || isTextAnnotationTool(tool) || isArrowOneClickTool(tool)) {
      return isTextAnnotationTool(tool)
        ? "Click to place note · drag pans"
        : isArrowOneClickTool(tool)
          ? "Click chart to place arrow marker"
          : "Click chart to place";
    }
    if (isCalloutTool(tool) || kind === "callout") return "Click arrow tip (1st point)";
    if (kind === "fibExt") return "Click trend start (1st point)";
    if (kind === "parallel" || kind === "fibChannel") return "Click channel start (1st point)";
    if (kind === "pitchfork" || kind === "pitchfan") return "Click baseline start (1st point)";
    if (kind === "fibCircles" || kind === "fibSpeedArcs") {
      return kind === "fibSpeedArcs"
        ? "Click arc center (1st point)"
        : "Click circle center (1st point)";
    }
    if (kind === "path") return "Click first point";
    if (isFreehandDrawTool(tool)) return "Drag to highlight · release to finish";
    if (tool === "anchoredVp") return "Click anchor bar for volume profile";
    if (tool === "fixedRangeVp") return "Click range start (1st point)";
    if (kind === "sineLine" || kind === "fibSpiral" || kind === "fibWedge" || kind === "sector") {
      return "Click first point";
    }
    if (isPatternDrawTool(tool)) {
      const spec = patternSpecForTool(tool);
      if (spec) {
        return `${spec.name}: click point ${spec.labels[0]} (1/${spec.count})`;
      }
    }
    if (kind === "polyline") return "Click first point · Enter to finish";
    if (kind === "arrow") return "Click tail (1st point) · second click sets arrow head";
    return "Click first point";
  }
  if (isZoom) return "Click zoom in · Shift+click zoom out";
  if (isPickDrawTool(tool)) return "Click drawing to select · drag to move · Delete removes";
  return "";
}

export function applyDefaultViewportToChart(chart: IChartApi | null, barCount: number): void {
  if (!chart || barCount < 1) return;
  try {
    if (barCount === 1) {
      chart.timeScale().fitContent();
      return;
    }
    const visible = Math.min(barCount - 1, Math.max(40, Math.floor(barCount * 0.18)));
    chart.timeScale().setVisibleLogicalRange({
      from: barCount - visible,
      to: barCount + 2,
    });
  } catch {
    /* chart not ready or disposed */
  }
}

const TIME_RANGE_BAR_COUNTS: Record<string, number> = {
  "1D": 24,
  "5D": 120,
  "1M": 180,
  "3M": 360,
  "6M": 420,
  YTD: 200,
  "1Y": 280,
  "5Y": 500,
};

export function applyTimeRangeToChart(
  chart: IChartApi | null,
  bars: readonly Bar[],
  key: string,
): boolean {
  if (!chart || !bars.length) return false;
  try {
    const ts = chart.timeScale();
    if (key === "All" || key === "fit" || bars.length < 2) {
      ts.fitContent();
      return true;
    }
    const n = Math.max(1, Math.min(bars.length - 1, TIME_RANGE_BAR_COUNTS[key] ?? 100));
    ts.setVisibleLogicalRange({
      from: bars.length - n,
      to: bars.length + 2,
    });
    return true;
  } catch {
    return false;
  }
}

export function buildChartContextMenuItems(
  props: LenaChartProps,
  onResetView: () => void,
): ContextMenuItem[] {
  return [
    {
      type: "item",
      label: props.logScale ? "Linear scale" : "Logarithmic scale",
      shortcut: "L",
      action: () => {
        props.onLogScale?.(!props.logScale);
        if (!props.logScale) props.onPctScale?.(false);
      },
    },
    {
      type: "item",
      label: props.autoScale ? "Lock scale" : "Auto scale",
      action: () => props.onAutoScale?.(!props.autoScale),
    },
    {
      type: "item",
      label: "Percent scale",
      action: () => {
        props.onPctScale?.(!props.pctScale);
        if (!props.pctScale) props.onLogScale?.(false);
      },
    },
    { type: "sep" },
    {
      type: "item",
      label: "Trend line",
      shortcut: "T",
      action: () => props.onToolChange?.("trend"),
    },
    {
      type: "item",
      label: "Horizontal line",
      shortcut: "H",
      action: () => props.onToolChange?.("horz"),
    },
    {
      type: "item",
      label: "Fib retracement",
      shortcut: "F",
      action: () => props.onToolChange?.("fibRetrace"),
    },
    { type: "sep" },
    {
      type: "item",
      label: "Reset view",
      action: onResetView,
    },
    {
      type: "item",
      label: "Remove selected",
      danger: true,
      action: () => {
        if (props.selectedDrawingId) props.onRemoveDrawing?.(props.selectedDrawingId);
      },
    },
    {
      type: "item",
      label: "Clear all drawings",
      danger: true,
      action: () => props.onClearDrawings?.(),
    },
  ];
}
