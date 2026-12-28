import type { MutableRefObject } from "react";
import type { IChartApi, ISeriesApi } from "./canvasChart";
import type { Bar } from "../data/ohlc";
import type { ExtraSeries, MainSeries } from "./rebuildSeries";
import type { ChartPoint, Drawing, LenaChartProps, ScreenPoint } from "./types";

export const PASS_TOOLS = new Set([
  "cursor",
  "cross",
  "dot",
  "tweetPin",
  "magnetWeak",
  "magnetStrong",
  "stay",
  "lock",
  "hide",
  "remove",
]);

export type PendingDrawing = {
  kind: Drawing["kind"];
  points: ChartPoint[];
};

export type DraftScreenState = {
  a: ScreenPoint;
  b: ScreenPoint;
  kind: Drawing["kind"];
  color: string;
  text?: string;
  chartA?: ChartPoint;
  chartB?: ChartPoint;
  barsPattern?: Drawing["barsPattern"];
  chartVertices?: ChartPoint[];
  vertices?: ScreenPoint[];
};

export type DragDrawingState = {
  id: string;
  origin: Drawing;
  anchorChart: ChartPoint;
  undoBase: Drawing[];
};

export type FreehandStrokeState = {
  points: ChartPoint[];
  pointerId: number;
};

export type LenaChartRefs = {
  hostRef: MutableRefObject<HTMLDivElement | null>;
  chartRef: MutableRefObject<IChartApi | null>;
  mainRef: MutableRefObject<MainSeries | null>;
  volRef: MutableRefObject<ISeriesApi<"Histogram"> | null>;
  extraRefs: MutableRefObject<ExtraSeries[]>;
  barsRef: MutableRefObject<Bar[]>;
  displayBarsRef: MutableRefObject<Bar[]>;
  propsRef: MutableRefObject<LenaChartProps>;
  pendingRef: MutableRefObject<PendingDrawing | null>;
  polylineFinishedAt?: number;
  dragRef: MutableRefObject<DragDrawingState | null>;
  freehandRef: MutableRefObject<FreehandStrokeState | null>;
  lastPriceLineRef: MutableRefObject<boolean>;
  mountedRef: MutableRefObject<boolean>;
};
