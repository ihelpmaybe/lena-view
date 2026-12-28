/** Experimental OffscreenCanvas path for rendering the drawing layer (local toggle). */

const STORAGE_KEY = "lena-view.offscreen-draw.v1";
const listeners = new Set<() => void>();
let unsavedValue: boolean | null = null;

export function loadOffscreenDrawEnabled(): boolean {
  if (unsavedValue !== null) return unsavedValue;
  try {
    if (typeof localStorage === "undefined") return false;
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveOffscreenDrawEnabled(on: boolean): void {
  try {
    if (typeof localStorage === "undefined") {
      unsavedValue = on;
    } else {
      localStorage.setItem(STORAGE_KEY, on ? "1" : "0");
      unsavedValue = null;
    }
  } catch {
    /* private mode: keep the preference for this session */
    unsavedValue = on;
  }
  for (const listener of listeners) listener();
}

export function subscribeOffscreenDraw(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      unsavedValue = null;
      listener();
    }
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/** True when the browser exposes OffscreenCanvas (experiment can actually run). */
export function offscreenCanvasSupported(): boolean {
  return typeof OffscreenCanvas !== "undefined";
}

/** The drawing renderer also needs Path2D to draw SVG paths. */
export function offscreenDrawingSupported(): boolean {
  return offscreenCanvasSupported() && typeof Path2D !== "undefined";
}

/** Create an OffscreenCanvas buffer for the drawing layer. */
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
