const STAY_KEY = "lena-stay-in-drawing";
const TZ_KEY = "lena-chart-timezone";
const DUAL_AXIS_KEY = "lena-compare-dual-axis";

export type ChartTimezone = "UTC" | "local" | "America/New_York" | "Europe/London" | "Asia/Tokyo";

export const CHART_TIMEZONE_OPTIONS: { id: ChartTimezone; label: string }[] = [
  { id: "local", label: "Local" },
  { id: "UTC", label: "UTC" },
  { id: "America/New_York", label: "New York" },
  { id: "Europe/London", label: "London" },
  { id: "Asia/Tokyo", label: "Tokyo" },
];

export function loadStayInDrawing(): boolean {
  try {
    return localStorage.getItem(STAY_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveStayInDrawing(on: boolean): void {
  try {
    localStorage.setItem(STAY_KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
}

export function loadChartTimezone(): ChartTimezone {
  try {
    const raw = localStorage.getItem(TZ_KEY);
    if (raw && CHART_TIMEZONE_OPTIONS.some((o) => o.id === raw)) {
      return raw as ChartTimezone;
    }
  } catch {
    /* ignore */
  }
  return "local";
}

export function saveChartTimezone(tz: ChartTimezone): void {
  try {
    localStorage.setItem(TZ_KEY, tz);
  } catch {
    /* ignore */
  }
}

/** IANA tz string for Lightweight Charts `localization.timezone`. */
export function loadCompareDualAxis(): boolean {
  try {
    const raw = localStorage.getItem(DUAL_AXIS_KEY);
    if (raw === "0") return false;
    if (raw === "1") return true;
  } catch {
    /* ignore */
  }
  return true;
}

export function saveCompareDualAxis(on: boolean): void {
  try {
    localStorage.setItem(DUAL_AXIS_KEY, on ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export function resolveChartTimezone(tz: ChartTimezone): string {
  if (tz === "local") {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }
  return tz;
}