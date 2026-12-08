import { useCallback, useRef, useState } from "react";
import type { DeskState } from "../hooks/useDeskState";

type Props = {
  desk: DeskState;
  /** Visible high/low for Y→price mapping. */
  priceHigh: number;
  priceLow: number;
};

/**
 * Drag from the right scale strip to place a local price-cross alert.
 * Approximate mapping from strip Y → price (desk chrome; not TV SaaS).
 */
export function PriceLineAlertDrag({ desk, priceHigh, priceLow }: Props) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [draftY, setDraftY] = useState<number | null>(null);
  const [draftPrice, setDraftPrice] = useState<number | null>(null);

  const yToPrice = useCallback(
    (clientY: number) => {
      const el = stripRef.current;
      if (!el) return priceLow;
      const rect = el.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (clientY - rect.top) / Math.max(1, rect.height)));
      // Invert: top = high
      const hi = Math.max(priceHigh, priceLow);
      const lo = Math.min(priceHigh, priceLow);
      return hi - t * (hi - lo || 1);
    },
    [priceHigh, priceLow],
  );

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    const p = yToPrice(e.clientY);
    setDraftY(e.clientY);
    setDraftPrice(p);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (draftY == null) return;
    setDraftY(e.clientY);
    setDraftPrice(yToPrice(e.clientY));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (draftPrice == null) return;
    const level = yToPrice(e.clientY);
    desk.addPriceLineAlert(level);
    setDraftY(null);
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
          setDraftY(null);
          setDraftPrice(null);
        }}
      />
      {draftPrice != null && draftY != null && stripRef.current && (
        <div
          className="price-alert-draft"
          style={{
            top: draftY - stripRef.current.getBoundingClientRect().top,
          }}
        >
          <span>{draftPrice.toPrecision(6)}</span>
        </div>
      )}
    </>
  );
}
