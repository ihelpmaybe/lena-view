import type { Time } from "../chart/canvasChart";
import { resolveChartTimezone, type ChartTimezone } from "./deskPrefs";

/** Format a native canvas time value in the desk timezone. */
export function localizationForTimezone(tz: ChartTimezone | undefined): {
  timeFormatter: (time: Time) => string;
} {
  const zone = resolveChartTimezone(tz ?? "local");
  const opts: Intl.DateTimeFormatOptions = {
    year: "2-digit",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  };
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat(undefined, { ...opts, timeZone: zone });
  } catch {
    fmt = new Intl.DateTimeFormat(undefined, { ...opts, timeZone: "UTC" });
  }
  return {
    timeFormatter: (time: Time) => {
      const sec =
        typeof time === "number"
          ? time
          : typeof time === "string"
            ? Math.floor(Date.parse(time) / 1000)
            : time && typeof time === "object" && "year" in time
              ? Math.floor(Date.UTC(time.year, time.month - 1, time.day) / 1000)
              : NaN;
      if (!Number.isFinite(sec)) return "";
      const date = new Date(sec * 1000);
      if (Number.isNaN(date.getTime())) return "";
      return fmt.format(date);
    },
  };
}
