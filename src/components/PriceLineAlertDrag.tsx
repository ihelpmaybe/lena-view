import { useCallback, useRef, useState } from "react";
import type { DeskState } from "../hooks/useDeskState";
import { chartPriceAtClientY } from "../chart/chartRegistry";

type Props = {
  desk: DeskState;
  /** Visible high/low for Y→price mapping. */
  priceHigh: number;
  priceLow: number;
};

/**
 * Drag from the right scale strip to place a local price-cross alert.
 * Maps the pointer through the chart's main price scale.
 */
export function PriceLineAlertDrag({ desk, priceHigh, priceLow }: Props) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [draftTop, setDraftTop] = useState<number | null>(null);
  const [draftPrice, setDraftPrice] = useState<number | null>(null);

  const measurePointer = useCallback(
    (clientY: number) => {
      const el = stripRef.current;
      if (!el) return { top: 0, price: priceLow };
      const rect = el.getBoundingClientRect();
      const clampedY = Math.min(rect.height, Math.max(0, clientY - rect.top));
      const t = clampedY / Math.max(1, rect.height);
      const hi = Math.max(priceHigh, priceLow);
      const lo = Math.min(priceHigh, priceLow);
      const chartPrice = chartPriceAtClientY(el, rect.top + clampedY);
      return { top: clampedY, price: chartPrice ?? hi - t * (hi - lo || 1) };
    },
    [priceHigh, priceLow],
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events without active pointer */
    }
    const { top, price } = measurePointer(e.clientY);
    setDraftTop(top);
    setDraftPrice(price);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draftTop == null) return;
    const { top, price } = measurePointer(e.clientY);
    setDraftTop(top);
    setDraftPrice(price);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draftPrice == null) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }
    const { price } = measurePointer(e.clientY);
    desk.addPriceLineAlert(price);
    setDraftTop(null);
    setDraftPrice(null);
  };

  const span = Math.abs(priceHigh - priceLow);
  if (!(span > 0) || !Number.isFinite(span)) return null;

  return (
    <>
      <div
        ref={stripRef}
        className="price-alert-strip"
        title="Drag to set price alert"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          setDraftTop(null);
          setDraftPrice(null);
        }}
      />
      {draftPrice != null && draftTop != null && (
        <div
          className="price-alert-draft"
          style={{ top: draftTop }}
        >
          <span>{draftPrice.toPrecision(6)}</span>
        </div>
      )}
    </>
  );
}
