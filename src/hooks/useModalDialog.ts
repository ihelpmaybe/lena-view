import { useEffect, useRef, type MouseEvent } from "react";

/**
 * Shared modal dialog behavior:
 * - Closes cleanly on Escape (single listener via ref, no churn).
 * - Restores prior focus on unmount when the previously focused element is still mounted.
 * - Closes on backdrop click ONLY when pointer press started on the backdrop itself
 *   (prevents accidental close when dragging a text selection out of the modal).
 */
export function useModalDialog(onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const backdropPressRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prevFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      }
    };
    window.addEventListener("keydown", onKey);

    // Move focus inside dialog if nothing inside it received autoFocus.
    const dlg = dialogRef.current;
    if (dlg && !dlg.contains(document.activeElement)) {
      dlg.focus({ preventScroll: true });
    }

    return () => {
      window.removeEventListener("keydown", onKey);
      if (prevFocus && prevFocus.isConnected) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  const backdropProps = {
    onMouseDown: (e: MouseEvent<HTMLDivElement>) => {
      backdropPressRef.current = e.target === e.currentTarget;
    },
    onClick: (e: MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget && backdropPressRef.current) {
        closeRef.current();
      }
      backdropPressRef.current = false;
    },
  };

  const dialogProps = {
    ref: dialogRef,
    role: "dialog" as const,
    "aria-modal": true as const,
    tabIndex: -1,
    onClick: (e: MouseEvent<HTMLDivElement>) => e.stopPropagation(),
  };

  return { backdropProps, dialogProps };
}
