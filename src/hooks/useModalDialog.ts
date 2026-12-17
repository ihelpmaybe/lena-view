import { useEffect, useRef, type MouseEvent } from "react";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute("hidden") && el.getAttribute("aria-hidden") !== "true",
  );
}

/**
 * Shared modal dialog behavior:
 * - Closes cleanly on Escape (single listener via ref, no churn).
 * - Traps Tab / Shift+Tab focus strictly inside the dialog.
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
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const dlg = dialogRef.current;
      if (!dlg) return;
      const focusables = getFocusableElements(dlg);
      if (!focusables.length) {
        e.preventDefault();
        dlg.focus({ preventScroll: true });
        return;
      }
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || active === dlg || !dlg.contains(active)) {
          e.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (active === last || !dlg.contains(active)) {
        e.preventDefault();
        first.focus({ preventScroll: true });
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
