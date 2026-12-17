import { lazy, Suspense, type ComponentProps } from "react";
import type { PriceScaleDock as PriceScaleDockType } from "./PriceScaleDock";

export type PriceScaleDockProps = ComponentProps<typeof PriceScaleDockType>;

const InnerPriceScaleDock = lazy(() =>
  import("./PriceScaleDock").then((m) => ({ default: m.PriceScaleDock })),
);

/** Code-split bottom-right price scale gear menu. */
export function LazyPriceScaleDock(props: PriceScaleDockProps) {
  return (
    <Suspense fallback={null}>
      <InnerPriceScaleDock {...props} />
    </Suspense>
  );
}
