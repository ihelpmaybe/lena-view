/**
 * Forecast / Projection / Ghost Feed — thin wire on existing long + extended kinds.
 * Full TV-style ghost bars stay out of scope; see docs/forecast-projection-ghost.md.
 */
import type { DrawingKind } from "../chart/types";

export type ForecastToolId = "forecast" | "ghostFeed" | "projection";

const FORECAST_TOOLS = new Set<string>(["forecast", "ghostFeed", "projection"]);

export function isForecastStubTool(tool: string): tool is ForecastToolId {
  return FORECAST_TOOLS.has(tool);
}

export type ForecastToolMeta = {
  kind: DrawingKind;
  tag: string;
  color?: string;
};

export function forecastToolMeta(tool: string): ForecastToolMeta | null {
  switch (tool) {
    case "forecast":
      return { kind: "long", tag: "Forecast", color: "#089981" };
    case "projection":
      return { kind: "extended", tag: "Projection" };
    case "ghostFeed":
      return { kind: "extended", tag: "@lena:ghost" };
    default:
      return null;
  }
}

export const GHOST_FEED_TAG = "@lena:ghost";

export function isGhostFeedDrawing(text: string | undefined): boolean {
  return text === GHOST_FEED_TAG;
}