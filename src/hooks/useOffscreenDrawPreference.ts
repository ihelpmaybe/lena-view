import { useSyncExternalStore } from "react";
import {
  loadOffscreenDrawEnabled,
  offscreenDrawingSupported,
  subscribeOffscreenDraw,
} from "../lib/offscreenDrawPrefs";

const serverSnapshot = () => false;

export function useOffscreenDrawPreference() {
  const enabled = useSyncExternalStore(
    subscribeOffscreenDraw,
    loadOffscreenDrawEnabled,
    serverSnapshot,
  );
  const supported = useSyncExternalStore(
    subscribeOffscreenDraw,
    offscreenDrawingSupported,
    serverSnapshot,
  );
  return { enabled, supported };
}
