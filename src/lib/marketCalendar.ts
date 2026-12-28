export type MarketCalendar = "crypto" | "us-equity" | "fx" | "japan";

const newYork = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
});
const tokyo = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Tokyo",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
});

export function marketCalendarFor(symbol?: string): MarketCalendar {
  if (!symbol) return "crypto";
  const s = symbol.toUpperCase();
  if (["EURUSD", "XAUUSD", "GBPUSD", "USDJPY"].includes(s)) return "fx";
  if (s === "NKY") return "japan";
  if (["AAPL", "NVDA", "TSLA", "SPY", "QQQ"].includes(s)) return "us-equity";
  return "crypto";
}

type Local = { date: string; year: number; month: number; day: number; minutes: number; weekday: string };
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function local(time: number, calendar: MarketCalendar): Local {
  const d = new Date(time * 1000);
  if (calendar === "crypto") {
    return {
      date: d.toISOString().slice(0, 10),
      year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
      minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
      weekday: weekdays[d.getUTCDay()]!,
    };
  }
  const parts = (calendar === "japan" ? tokyo : newYork).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    year: Number(get("year")), month: Number(get("month")), day: Number(get("day")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    weekday: get("weekday"),
  };
}

function key(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}
function nthWeekday(year: number, month: number, weekday: number, n: number): number {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
}
function easter(year: number): [number, number] {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}

const holidayCache = new Map<number, Set<string>>();
function usHolidays(year: number): Set<string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const out = new Set<string>();
  const fixed = (month: number, day: number) => {
    const wd = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (wd === 6) {
      if (!(month === 1 && day === 1)) out.add(key(year, month, day - 1));
    } else if (wd === 0) out.add(key(year, month, day + 1));
    else out.add(key(year, month, day));
  };
  fixed(1, 1);
  out.add(key(year, 1, nthWeekday(year, 1, 1, 3)));
  out.add(key(year, 2, nthWeekday(year, 2, 1, 3)));
  const [em, ed] = easter(year);
  out.add(key(year, em, ed - 2));
  const may31 = new Date(Date.UTC(year, 4, 31)).getUTCDay();
  out.add(key(year, 5, 31 - ((may31 - 1 + 7) % 7)));
  if (year >= 2022) fixed(6, 19);
  fixed(7, 4);
  out.add(key(year, 9, nthWeekday(year, 9, 1, 1)));
  out.add(key(year, 11, nthWeekday(year, 11, 4, 4)));
  fixed(12, 25);
  holidayCache.set(year, out);
  return out;
}

/** Session identifier for a timestamp. Crypto sessions follow the UTC trading day. */
export function marketSessionKey(time: number, symbol?: string): string {
  if (!Number.isFinite(time) || Number.isNaN(new Date(time * 1000).getTime())) return "invalid";
  const calendar = marketCalendarFor(symbol);
  if (calendar === "fx") {
    // FX rolls over at 17:00 New York time.
    const l = local(time, calendar);
    if (l.minutes >= 17 * 60) return key(l.year, l.month, l.day + 1);
    return l.date;
  }
  return local(time, calendar).date;
}

export function isMarketOpen(time: number, symbol?: string): boolean {
  const calendar = marketCalendarFor(symbol);
  if (calendar === "crypto") return true;
  const l = local(time, calendar);
  if (calendar === "fx") {
    if (l.weekday === "Sat") return false;
    if (l.weekday === "Fri" && l.minutes >= 17 * 60) return false;
    if (l.weekday === "Sun" && l.minutes < 17 * 60) return false;
    return true;
  }
  if (l.weekday === "Sat" || l.weekday === "Sun") return false;
  if (calendar === "japan") {
    return (l.minutes >= 9 * 60 && l.minutes < 11 * 60 + 30) ||
      (l.minutes >= 12 * 60 + 30 && l.minutes < 15 * 60 + 30);
  }
  if (usHolidays(l.year).has(l.date)) return false;
  const thanksgiving = nthWeekday(l.year, 11, 4, 4);
  const early =
    (l.month === 11 && l.day === thanksgiving + 1) ||
    (l.month === 12 && l.day === 24) ||
    (l.month === 7 && l.day === 3);
  return l.minutes >= 9 * 60 + 30 && l.minutes < (early ? 13 : 16) * 60;
}
