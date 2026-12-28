/**
 * Forecast / Projection / Ghost Feed — local drawing tools.
 * See docs/forecast-projection-ghost.md.
 */
import type { DrawingKind } from "../chart/types";

export type ForecastToolId = "forecast" | "ghostFeed" | "projection";

const FORECAST_TOOLS = new Set<string>(["forecast", "ghostFeed", "projection"]);

/** Retained for compatibility; these tools now have dedicated behavior. */
export function isForecastStubTool(_tool: string): _tool is ForecastToolId {
  return false;
}

export type ForecastToolMeta = {
  kind: DrawingKind;
  tag: string;
  color?: string;
};

export function forecastToolMeta(tool: string): ForecastToolMeta | null {
  if (!FORECAST_TOOLS.has(tool)) return null;
  switch (tool) {
    case "forecast":
      return { kind: "forecast", tag: "Forecast" };
    case "projection":
      return { kind: "projection", tag: "Projection" };
    case "ghostFeed":
      return { kind: "ghostFeed", tag: "@lena:ghost" };
    default:
      return null;
  }
}

export const GHOST_FEED_TAG = "@lena:ghost";

export function isGhostFeedDrawing(text: string | undefined): boolean {
  return text === GHOST_FEED_TAG;
}
