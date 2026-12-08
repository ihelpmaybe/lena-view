/** Experimental OffscreenCanvas path for drawing-layer bitmap cache (local toggle). */

const STORAGE_KEY = "lena-view.offscreen-draw.v1";

export function loadOffscreenDrawEnabled(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveOffscreenDrawEnabled(on: boolean): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
}

/** True when the browser exposes OffscreenCanvas (experiment can actually run). */
export function offscreenCanvasSupported(): boolean {
  return typeof OffscreenCanvas !== "undefined";
}

/**
 * Create a small OffscreenCanvas when the experiment is on and supported.
 * Hosts can use this as a scratch bitmap; SVG DrawingLayer stays the live path.
 */
export function tryCreateOffscreenDrawBuffer(
  width: number,
  height: number,
): OffscreenCanvas | null {
  if (!offscreenCanvasSupported()) return null;
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  try {
    return new OffscreenCanvas(w, h);
  } catch {
    return null;
  }
}
