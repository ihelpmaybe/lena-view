import { lazy, Suspense, type ComponentProps } from "react";

const LazyAboutModal = lazy(() =>
  import("./AboutModal").then((m) => ({ default: m.AboutModal })),
);
export function AboutModal(
  props: ComponentProps<typeof import("./AboutModal").AboutModal>,
) {
  return (
    <Suspense fallback={null}>
      <LazyAboutModal {...props} />
    </Suspense>
  );
}

const LazyHotkeyHelpModal = lazy(() =>
  import("./HotkeyHelpModal").then((m) => ({ default: m.HotkeyHelpModal })),
);
export function HotkeyHelpModal(
  props: ComponentProps<typeof import("./HotkeyHelpModal").HotkeyHelpModal>,
) {
  return (
    <Suspense fallback={null}>
      <LazyHotkeyHelpModal {...props} />
    </Suspense>
  );
}

const LazyToolsCatalogModal = lazy(() =>
  import("./ToolsCatalogModal").then((m) => ({ default: m.ToolsCatalogModal })),
);
export function ToolsCatalogModal(
  props: ComponentProps<typeof import("./ToolsCatalogModal").ToolsCatalogModal>,
) {
  return (
    <Suspense fallback={null}>
      <LazyToolsCatalogModal {...props} />
    </Suspense>
  );
}

const LazyTweetPasteModal = lazy(() =>
  import("./TweetPasteModal").then((m) => ({ default: m.TweetPasteModal })),
);
export function TweetPasteModal(
  props: ComponentProps<typeof import("./TweetPasteModal").TweetPasteModal>,
) {
  return (
    <Suspense fallback={null}>
      <LazyTweetPasteModal {...props} />
    </Suspense>
  );
}

const LazyGoToDateModal = lazy(() =>
  import("./GoToDateModal").then((m) => ({ default: m.GoToDateModal })),
);
export function GoToDateModal(
  props: ComponentProps<typeof import("./GoToDateModal").GoToDateModal>,
) {
  return (
    <Suspense fallback={null}>
      <LazyGoToDateModal {...props} />
    </Suspense>
  );
}

const LazyCompareSymbolPickerModal = lazy(() =>
  import("./CompareSymbolPickerModal").then((m) => ({
    default: m.CompareSymbolPickerModal,
  })),
);
export function CompareSymbolPickerModal(
  props: ComponentProps<
    typeof import("./CompareSymbolPickerModal").CompareSymbolPickerModal
  >,
) {
  return (
    <Suspense fallback={null}>
      <LazyCompareSymbolPickerModal {...props} />
    </Suspense>
  );
}

const LazySymbolSearchModal = lazy(() =>
  import("./SymbolSearchModal").then((m) => ({ default: m.SymbolSearchModal })),
);
export function SymbolSearchModal(
  props: ComponentProps<typeof import("./SymbolSearchModal").SymbolSearchModal>,
) {
  return (
    <Suspense fallback={null}>
      <LazySymbolSearchModal {...props} />
    </Suspense>
  );
}

const LazyIndicatorModal = lazy(() =>
  import("./IndicatorModal").then((m) => ({ default: m.IndicatorModal })),
);
export function IndicatorModal(
  props: ComponentProps<typeof import("./IndicatorModal").IndicatorModal>,
) {
  return (
    <Suspense fallback={null}>
      <LazyIndicatorModal {...props} />
    </Suspense>
  );
}

const LazySettingsModal = lazy(() =>
  import("./SettingsModal").then((m) => ({ default: m.SettingsModal })),
);
export function SettingsModal(
  props: ComponentProps<typeof import("./SettingsModal").SettingsModal>,
) {
  return (
    <Suspense fallback={null}>
      <LazySettingsModal {...props} />
    </Suspense>
  );
}

const LazyBottomDock = lazy(() =>
  import("./BottomDock").then((m) => ({ default: m.BottomDock })),
);
export function BottomDock(
  props: ComponentProps<typeof import("./BottomDock").BottomDock>,
) {
  return (
    <Suspense fallback={null}>
      <LazyBottomDock {...props} />
    </Suspense>
  );
}

const LazyObjectTreePanel = lazy(() =>
  import("./panels/ObjectTreePanel").then((m) => ({
    default: m.ObjectTreePanel,
  })),
);
export function ObjectTreePanel(
  props: ComponentProps<
    typeof import("./panels/ObjectTreePanel").ObjectTreePanel
  >,
) {
  return (
    <Suspense fallback={null}>
      <LazyObjectTreePanel {...props} />
    </Suspense>
  );
}

const LazyAlertsPanel = lazy(() =>
  import("./panels/AlertsPanel").then((m) => ({ default: m.AlertsPanel })),
);
export function AlertsPanel(
  props: ComponentProps<typeof import("./panels/AlertsPanel").AlertsPanel>,
) {
  return (
    <Suspense fallback={null}>
      <LazyAlertsPanel {...props} />
    </Suspense>
  );
}

const LazyAlertLogPanel = lazy(() =>
  import("./panels/AlertLogPanel").then((m) => ({ default: m.AlertLogPanel })),
);
export function AlertLogPanel(
  props: ComponentProps<typeof import("./panels/AlertLogPanel").AlertLogPanel>,
) {
  return (
    <Suspense fallback={null}>
      <LazyAlertLogPanel {...props} />
    </Suspense>
  );
}

const LazyCalendarPanel = lazy(() =>
  import("./panels/CalendarPanel").then((m) => ({ default: m.CalendarPanel })),
);
export function CalendarPanel() {
  return (
    <Suspense fallback={null}>
      <LazyCalendarPanel />
    </Suspense>
  );
}

const LazyDetailsPanel = lazy(() =>
  import("./panels/DetailsPanel").then((m) => ({ default: m.DetailsPanel })),
);
export function DetailsPanel(
  props: ComponentProps<typeof import("./panels/DetailsPanel").DetailsPanel>,
) {
  return (
    <Suspense fallback={null}>
      <LazyDetailsPanel {...props} />
    </Suspense>
  );
}

const LazyHotlistPanel = lazy(() =>
  import("./panels/HotlistPanel").then((m) => ({ default: m.HotlistPanel })),
);
export function HotlistPanel(
  props: ComponentProps<typeof import("./panels/HotlistPanel").HotlistPanel>,
) {
  return (
    <Suspense fallback={null}>
      <LazyHotlistPanel {...props} />
    </Suspense>
  );
}

const LazyIdeasPanel = lazy(() =>
  import("./panels/IdeasPanel").then((m) => ({ default: m.IdeasPanel })),
);
export function IdeasPanel(
  props: ComponentProps<typeof import("./panels/IdeasPanel").IdeasPanel>,
) {
  return (
    <Suspense fallback={null}>
      <LazyIdeasPanel {...props} />
    </Suspense>
  );
}

const LazyNewsPanel = lazy(() =>
  import("./panels/NewsPanel").then((m) => ({ default: m.NewsPanel })),
);
export function NewsPanel(
  props: ComponentProps<typeof import("./panels/NewsPanel").NewsPanel>,
) {
  return (
    <Suspense fallback={null}>
      <LazyNewsPanel {...props} />
    </Suspense>
  );
}

const LazyDrawingPropertiesPanel = lazy(() =>
  import("./DrawingPropertiesPanel").then((m) => ({
    default: m.DrawingPropertiesPanel,
  })),
);
export function DrawingPropertiesPanel(
  props: ComponentProps<
    typeof import("./DrawingPropertiesPanel").DrawingPropertiesPanel
  >,
) {
  return (
    <Suspense fallback={null}>
      <LazyDrawingPropertiesPanel {...props} />
    </Suspense>
  );
}

const LazyCsvImportDropZone = lazy(() =>
  import("./CsvImportDropZone").then((m) => ({ default: m.CsvImportDropZone })),
);
export function CsvImportDropZone(
  props: ComponentProps<typeof import("./CsvImportDropZone").CsvImportDropZone>,
) {
  return (
    <Suspense fallback={null}>
      <LazyCsvImportDropZone {...props} />
    </Suspense>
  );
}

export { ChartCanvas } from "./ChartCanvas";

export { HeaderBar } from "./HeaderBar";

const LazyIndicatorLegend = lazy(() =>
  import("./IndicatorLegend").then((m) => ({ default: m.IndicatorLegend })),
);
export function IndicatorLegend(
  props: ComponentProps<typeof import("./IndicatorLegend").IndicatorLegend>,
) {
  return (
    <Suspense fallback={null}>
      <LazyIndicatorLegend {...props} />
    </Suspense>
  );
}

export { LeftToolbar } from "./LeftToolbar";

export { RightSidebar } from "./RightSidebar";

export { StatusBar } from "./StatusBar";

export { TopToolbar } from "./TopToolbar";

export { WatchlistPanel } from "./panels/WatchlistPanel";
