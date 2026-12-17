import { lazy, Suspense, useEffect } from "react";
import type { DrawingLayerProps } from "./DrawingLayer";

export type { DrawingLayerProps };

let layerPromise: Promise<{ default: typeof import("./DrawingLayer").DrawingLayer }> | null = null;

function loadDrawingLayer() {
  if (!layerPromise) {
    layerPromise = import("./DrawingLayer").then((m) => ({ default: m.DrawingLayer }));
  }
  return layerPromise;
}

const InnerDrawingLayer = lazy(loadDrawingLayer);

/** Code-split SVG drawing overlay — avoids loading geometry code until drawings or placement exist. */
export function LazyDrawingLayer(props: DrawingLayerProps) {
  const hasVisibleDrawings = props.drawings.some((d) => !d.hidden);

  // Preload the SVG layer as soon as a drawing tool is armed so the first draft renders without delay.
  useEffect(() => {
    if (props.placing || hasVisibleDrawings || props.draft) {
      void loadDrawingLayer();
    }
  }, [props.placing, hasVisibleDrawings, props.draft]);

  if (!hasVisibleDrawings && !props.draft) return null;

  return (
    <Suspense fallback={null}>
      <InnerDrawingLayer {...props} />
    </Suspense>
  );
}
