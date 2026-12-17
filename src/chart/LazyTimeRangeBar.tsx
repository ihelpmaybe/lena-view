import { lazy, Suspense } from "react";
import type { TimeRangeBarProps } from "./TimeRangeBar";

export type { TimeRangeBarProps };

const InnerTimeRangeBar = lazy(() =>
  import("./TimeRangeBar").then((m) => ({ default: m.TimeRangeBar })),
);

/** Code-split bottom time-range chips over the chart time axis. */
export function LazyTimeRangeBar(props: TimeRangeBarProps) {
  return (
    <Suspense fallback={null}>
      <InnerTimeRangeBar {...props} />
    </Suspense>
  );
}
