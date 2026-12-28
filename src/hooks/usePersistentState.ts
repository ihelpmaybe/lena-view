import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

export const DESK_STORAGE_PREFIX = "lena-view:desk:v1:";

export function readDeskStorage(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(DESK_STORAGE_PREFIX + key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function writeDeskStorage(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(DESK_STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Keep the in-memory state usable when browser storage is unavailable or full.
  }
}

function compatible(value: unknown, fallback: unknown): boolean {
  if (fallback === null) return value === null || (typeof value === "object" && value !== null);
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (typeof fallback === "number") return typeof value === "number" && Number.isFinite(value);
  if (typeof fallback === "object") {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  return typeof value === typeof fallback;
}

export function loadDeskValue<T>(
  key: string,
  initial: T | (() => T),
  restore?: (value: unknown) => T | undefined,
): T {
  const fallback = typeof initial === "function" ? (initial as () => T)() : initial;
  const saved = readDeskStorage(key);
  if (saved === undefined) return fallback;
  try {
    if (restore) {
      const restored = restore(saved);
      return restored === undefined ? fallback : restored;
    }
    return compatible(saved, fallback) ? saved as T : fallback;
  } catch {
    return fallback;
  }
}

export function useSaveDeskValue<T>(key: string, value: T): void {
  const previous = useRef(value);
  useEffect(() => {
    if (Object.is(previous.current, value)) return;
    previous.current = value;
    writeDeskStorage(key, value);
  }, [key, value]);
}

export function usePersistentState<T>(
  key: string,
  initial: T | (() => T),
  restore?: (value: unknown) => T | undefined,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => loadDeskValue(key, initial, restore));
  useSaveDeskValue(key, value);
  return [value, setValue];
}

export function oneOf<T>(allowed: readonly T[]): (value: unknown) => T | undefined {
  return (value) => allowed.includes(value as T) ? value as T : undefined;
}
