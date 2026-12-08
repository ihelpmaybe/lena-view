import type { Time } from "lightweight-charts";
import { resolveChartTimezone, type ChartTimezone } from "./deskPrefs";

/** Format a LW Charts time value in the desk timezone. */
export function localizationForTimezone(tz: ChartTimezone | undefined): {
  timeFormatter: (time: Time) => string;
} {
  const zone = resolveChartTimezone(tz ?? "local");
  const fmt = new Intl.DateTimeFormat(undefined, {
    timeZone: zone,
    year: "2-digit",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return {
    timeFormatter: (time: Time) => {
      const sec =
        typeof time === "number"
          ? time
          : typeof time === "string"
            ? Math.floor(Date.parse(time) / 1000)
            : time && typeof time === "object" && "year" in time
              ? Math.floor(Date.UTC(time.year, time.month - 1, time.day) / 1000)
              : 0;
      return fmt.format(new Date(sec * 1000));
    },
  };
}
