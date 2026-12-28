export type LocalNews = {
  id: string;
  title: string;
  source: string;
  date: string;
  symbol: string;
  summary: string;
  url: string;
};

export type Impact = "high" | "med" | "low";

export type LocalCalendarEvent = {
  id: string;
  title: string;
  date: string;
  impact: Impact;
  actual: string;
  forecast: string;
  prior: string;
};

export type IdeaDirection = "Long" | "Short" | "Neutral";

export type LocalIdea = {
  id: string;
  title: string;
  symbol: string;
  interval: string;
  direction: IdeaDirection;
  body: string;
  createdAt: string;
  updatedAt: string;
};

export const LOCAL_CONTENT_KEYS = {
  news: "lena-view.local-news.v1",
  calendar: "lena-view.local-calendar.v1",
  ideas: "lena-view.local-ideas.v1",
} as const;

export const MAX_LOCAL_CONTENT = 500;

export function localContentId(): string {
  return `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function record(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Each entry must be an object.");
  }
  return raw as Record<string, unknown>;
}

function text(row: Record<string, unknown>, key: string, max = 500): string {
  const value = row[key];
  if (value == null) return "";
  if (typeof value !== "string") throw new Error(`"${key}" must be text.`);
  const result = value.trim();
  if (result.length > max) throw new Error(`"${key}" is too long (maximum ${max} characters).`);
  return result;
}

function required(row: Record<string, unknown>, key: string, max = 500): string {
  const value = text(row, key, max);
  if (!value) throw new Error(`"${key}" is required.`);
  return value;
}

function isoDate(row: Record<string, unknown>, key: string): string {
  const value = required(row, key, 100);
  const time = Date.parse(value);
  if (!Number.isFinite(time)) throw new Error(`"${key}" must be a valid date.`);
  return new Date(time).toISOString();
}

export function safeNewsUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    /* invalid URL */
  }
  throw new Error("News links must be valid http or https URLs.");
}

export function parseLocalNews(raw: unknown): LocalNews {
  const r = record(raw);
  return {
    id: text(r, "id", 100) || localContentId(),
    title: required(r, "title", 300),
    source: text(r, "source", 120) || "Local",
    date: isoDate(r, "date"),
    symbol: text(r, "symbol", 64).toUpperCase(),
    summary: text(r, "summary", 5000),
    url: safeNewsUrl(text(r, "url", 2000)),
  };
}

export function parseLocalCalendarEvent(raw: unknown): LocalCalendarEvent {
  const r = record(raw);
  const impact = r.impact ?? "med";
  if (impact !== "high" && impact !== "med" && impact !== "low") {
    throw new Error('"impact" must be high, med, or low.');
  }
  return {
    id: text(r, "id", 100) || localContentId(),
    title: required(r, "title", 300),
    date: isoDate(r, "date"),
    impact,
    actual: text(r, "actual", 100),
    forecast: text(r, "forecast", 100),
    prior: text(r, "prior", 100),
  };
}

export function parseLocalIdea(raw: unknown): LocalIdea {
  const r = record(raw);
  const direction = r.direction;
  if (direction !== "Long" && direction !== "Short" && direction !== "Neutral") {
    throw new Error("Choose a valid idea direction.");
  }
  const createdAt = isoDate(r, "createdAt");
  return {
    id: text(r, "id", 100) || localContentId(),
    title: required(r, "title", 300),
    symbol: required(r, "symbol", 64).toUpperCase(),
    interval: required(r, "interval", 30),
    direction,
    body: required(r, "body", 10000),
    createdAt,
    updatedAt: r.updatedAt ? isoDate(r, "updatedAt") : createdAt,
  };
}

export function parseLocalCollection<T extends { id: string }>(
  raw: unknown,
  parse: (item: unknown) => T,
): T[] {
  if (!Array.isArray(raw)) throw new Error("Expected a JSON array of entries.");
  if (raw.length > MAX_LOCAL_CONTENT) {
    throw new Error(`A maximum of ${MAX_LOCAL_CONTENT} entries is supported.`);
  }
  const ids = new Set<string>();
  return raw.map((item, index) => {
    let parsed: T;
    try {
      parsed = parse(item);
    } catch (e) {
      throw new Error(`Entry ${index + 1}: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (ids.has(parsed.id)) {
      const id = localContentId();
      parsed = { ...parsed, id };
    }
    ids.add(parsed.id);
    return parsed;
  });
}

export function loadLocalCollection<T extends { id: string }>(
  key: string,
  parse: (item: unknown) => T,
): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: T[] = [];
    const ids = new Set<string>();
    for (const item of parsed.slice(0, MAX_LOCAL_CONTENT)) {
      try {
        const row = parse(item);
        if (!ids.has(row.id)) {
          ids.add(row.id);
          out.push(row);
        }
      } catch {
        /* Skip invalid stored entries. */
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function saveLocalCollection<T>(key: string, rows: T[]): void {
  if (rows.length > MAX_LOCAL_CONTENT) {
    throw new Error(`A maximum of ${MAX_LOCAL_CONTENT} entries is supported.`);
  }
  try {
    localStorage.setItem(key, JSON.stringify(rows));
  } catch {
    throw new Error("Could not save to local storage. Check available browser storage.");
  }
}

function childText(parent: Element, names: string[]): string {
  for (const name of names) {
    for (const child of Array.from(parent.children)) {
      if (child.localName === name) {
        const value = child.textContent?.trim() ?? "";
        if (value) return value;
      }
    }
  }
  return "";
}

function plainText(value: string): string {
  if (!/[<&]/.test(value)) return value.trim();
  const doc = new DOMParser().parseFromString(value, "text/html");
  doc.querySelectorAll("script, style").forEach((el) => el.remove());
  return (doc.body.textContent ?? "").trim();
}

/** Parse a user-selected local JSON, RSS, or Atom file. */
export function parseNewsFile(content: string, sourceOverride = ""): LocalNews[] {
  const trimmed = content.replace(/^\uFEFF/, "").trim();
  if (!trimmed) throw new Error("The selected news file is empty.");
  let rows: LocalNews[];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error("The news file contains invalid JSON.");
    }
    rows = parseLocalCollection(parsed, parseLocalNews);
  } else {
    const doc = new DOMParser().parseFromString(trimmed, "application/xml");
    if (doc.querySelector("parsererror")) {
      throw new Error("Choose a valid JSON, RSS, or Atom news file.");
    }
    const root = doc.documentElement;
    const isRss = root.localName === "rss" || root.localName === "RDF";
    const isAtom = root.localName === "feed";
    if (!isRss && !isAtom) throw new Error("Choose a valid JSON, RSS, or Atom news file.");
    const channel = isRss
      ? Array.from(root.children).find((c) => c.localName === "channel") ?? root
      : root;
    const feedTitle = plainText(childText(channel, ["title"])) || "Local feed";
    const items = Array.from(doc.getElementsByTagName("*")).filter(
      (el) => el.localName === (isAtom ? "entry" : "item"),
    );
    const fallbackDate = new Date().toISOString();
    rows = parseLocalCollection(
      items.map((item) => {
        const dateRaw = childText(item, ["pubDate", "published", "updated", "date"]);
        let link = "";
        if (isAtom) {
          const links = Array.from(item.children).filter((c) => c.localName === "link");
          const alternate = links.find((l) => !l.getAttribute("rel") || l.getAttribute("rel") === "alternate");
          link = alternate?.getAttribute("href") ?? "";
        } else {
          link = childText(item, ["link"]);
        }
        let url = "";
        try {
          url = safeNewsUrl(link);
        } catch {
          /* Ignore unsupported links in imported feeds. */
        }
        const parsedDate = Date.parse(dateRaw);
        return {
          title: plainText(childText(item, ["title"])).slice(0, 300),
          source: feedTitle.slice(0, 120),
          date: Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : fallbackDate,
          summary: plainText(childText(item, ["description", "summary", "content"])).slice(0, 5000),
          url,
        };
      }),
      parseLocalNews,
    );
  }
  const source = sourceOverride.trim().slice(0, 120);
  return source ? rows.map((r) => ({ ...r, source })) : rows;
}

export function mergeLocalCollection<T extends { id: string }>(
  current: T[],
  incoming: T[],
  replace: boolean,
): T[] {
  if (replace) {
    if (incoming.length > MAX_LOCAL_CONTENT) {
      throw new Error(`A maximum of ${MAX_LOCAL_CONTENT} entries is supported.`);
    }
    return incoming;
  }
  if (current.length + incoming.length > MAX_LOCAL_CONTENT) {
    throw new Error(`A maximum of ${MAX_LOCAL_CONTENT} entries is supported.`);
  }
  const ids = new Set(current.map((r) => r.id));
  const added = incoming.map((row) => {
    let id = row.id;
    while (ids.has(id)) id = localContentId();
    ids.add(id);
    return id === row.id ? row : { ...row, id };
  });
  return [...current, ...added];
}

/** Convert an ISO timestamp to the value used by datetime-local inputs. */
export function toLocalDateTimeInput(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalDateTimeInput(value: string): string {
  const d = new Date(value);
  if (!value || !Number.isFinite(d.getTime())) throw new Error("Enter a valid date and time.");
  return d.toISOString();
}
