import type { TweetContent, TweetReference } from "../chart/types";

type Obj = Record<string, unknown>;

const cache = new Map<string, Promise<TweetContent>>();

function obj(value: unknown): Obj {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Obj : {};
}

function str(value: unknown, max = 4000): string {
  return typeof value === "string"
    ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max)
    : "";
}

function handle(value: unknown): string {
  const h = str(value, 100).replace(/^@/, "");
  return /^[A-Za-z0-9_]{1,50}$/.test(h) ? h : "";
}

export function tweetHandleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const part = u.pathname.split("/")[1] ?? "";
    return part.toLowerCase() === "i" ? "" : handle(part);
  } catch {
    return "";
  }
}

async function getJson(url: string): Promise<Obj> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw new Error(`Tweet request failed (${response.status})`);
    return obj(await response.json());
  } finally {
    clearTimeout(timer);
  }
}

async function fxTweet(id: string): Promise<Obj> {
  const data = await getJson(`https://api.fxtwitter.com/i/status/${encodeURIComponent(id)}`);
  const tweet = obj(data.tweet);
  if (String(tweet.id ?? "") !== id) throw new Error("Tweet content unavailable");
  return tweet;
}

function mediaOf(tweet: Obj): string[] {
  const media = obj(tweet.media);
  const list = Array.isArray(media.all) ? media.all : [];
  return list.slice(0, 4).map((item) => {
    const m = obj(item);
    const kind = m.type === "video" ? "Video" : m.type === "gif" ? "GIF" : "Image";
    const alt = str(m.altText ?? m.alt_text, 300);
    return alt ? `${kind}: ${alt}` : kind;
  });
}

function safeImageUrl(value: unknown): string {
  if (typeof value !== "string" || value.length > 2048) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    const host = url.hostname.toLowerCase();
    if (host !== "pbs.twimg.com" && !host.endsWith(".twimg.com")) return "";
    return url.href;
  } catch {
    return "";
  }
}

function imagesOf(tweet: Obj): { url: string; alt?: string }[] {
  const media = obj(tweet.media);
  const list = Array.isArray(media.all) ? media.all : Array.isArray(media.photos) ? media.photos : [];
  const images: { url: string; alt?: string }[] = [];
  for (const item of list.slice(0, 4)) {
    const m = obj(item);
    const url = safeImageUrl(m.type === "video" || m.type === "gif" ? m.thumbnail_url : m.url);
    if (!url) continue;
    const alt = str(m.altText ?? m.alt_text, 300);
    images.push(alt ? { url, alt } : { url });
  }
  return images;
}

function reference(tweet: Obj): TweetReference {
  const author = obj(tweet.author);
  const id = str(tweet.id, 25);
  const h = handle(author.screen_name);
  return {
    authorName: str(author.name, 200) || h,
    authorHandle: h,
    text: str(tweet.text) || mediaOf(tweet).join(", "),
    ...(/^\d{5,25}$/.test(id) ? { url: `https://x.com/${h || "i/web"}/status/${id}` } : {}),
  };
}

async function fromFx(id: string): Promise<TweetContent> {
  const tweet = await fxTweet(id);
  const base = reference(tweet);
  if (!base.authorName && !base.authorHandle) throw new Error("Tweet author unavailable");
  const media = mediaOf(tweet);
  if (!base.text && !media.length && !tweet.quote) throw new Error("Tweet content unavailable");
  const content: TweetContent = {
    authorName: base.authorName,
    authorHandle: base.authorHandle,
    text: base.text,
  };
  const replyTo = handle(tweet.replying_to);
  if (replyTo) content.replyTo = replyTo;
  const parentId = str(tweet.replying_to_status, 25);
  if (/^\d{5,25}$/.test(parentId) && parentId !== id) {
    try {
      content.reply = reference(await fxTweet(parentId));
    } catch {
      // The reply handle is still available when the parent post is not.
    }
  }
  const quote = obj(tweet.quote);
  if (quote.text !== undefined || quote.author !== undefined) content.quote = reference(quote);
  if (media.length) content.media = media;
  const images = imagesOf(tweet);
  if (images.length) content.images = images;
  return content;
}

async function fromOEmbed(id: string, url: string): Promise<TweetContent> {
  const h = tweetHandleFromUrl(url);
  const canonical = `https://x.com/${h || "i/web"}/status/${id}`;
  const data = await getJson(
    `https://publish.x.com/oembed?omit_script=true&dnt=true&url=${encodeURIComponent(canonical)}`,
  );
  if (typeof DOMParser === "undefined") throw new Error("Tweet content unavailable");
  const doc = new DOMParser().parseFromString(typeof data.html === "string" ? data.html : "", "text/html");
  for (const el of doc.querySelectorAll("script, style")) el.remove();
  for (const br of doc.querySelectorAll("br")) br.replaceWith("\n");
  const quote = doc.querySelector("blockquote");
  const paragraphs = quote ? [...quote.querySelectorAll("p")] : [];
  const text = str(paragraphs.map((p) => p.textContent ?? "").join("\n\n"));
  const authorUrl = str(data.author_url, 500);
  let authorHandle = h;
  try {
    authorHandle = handle(new URL(authorUrl).pathname.split("/")[1]) || h;
  } catch {
    // Use the handle from the original link.
  }
  const authorName = str(data.author_name, 200) || authorHandle;
  if (!authorName || (!text && !paragraphs.length)) throw new Error("Tweet content unavailable");
  return { authorName, authorHandle, text };
}

/** Resolve public tweet content only after the user adds or previews a tweet. */
export function loadTweetContent(id: string, url: string): Promise<TweetContent> {
  if (!/^\d{5,25}$/.test(id)) return Promise.reject(new Error("Invalid tweet ID"));
  const cached = cache.get(id);
  if (cached) return cached;
  const promise = fromFx(id)
    .catch(() => fromOEmbed(id, url))
    .catch((error: unknown) => {
      cache.delete(id);
      throw error;
    });
  cache.set(id, promise);
  return promise;
}

export function sanitizeTweetContent(raw: unknown): TweetContent | undefined {
  const c = obj(raw);
  if (typeof c.authorName !== "string" || typeof c.authorHandle !== "string" || typeof c.text !== "string") {
    return undefined;
  }
  const ref = (value: unknown): TweetReference | undefined => {
    const r = obj(value);
    if (typeof r.text !== "string") return undefined;
    const h = handle(r.authorHandle);
    let url: string | undefined;
    if (typeof r.url === "string") {
      try {
        const u = new URL(r.url);
        if (u.protocol === "https:" && u.hostname === "x.com" && /^\/[^/]+(?:\/web)?\/status\/\d+$/.test(u.pathname)) {
          url = u.href;
        }
      } catch {
        // Ignore invalid links.
      }
    }
    return {
      authorName: str(r.authorName, 200),
      authorHandle: h,
      text: str(r.text),
      ...(url ? { url } : {}),
    };
  };
  const reply = ref(c.reply);
  const quote = ref(c.quote);
  const replyTo = handle(c.replyTo);
  const media = Array.isArray(c.media) ? c.media.filter((m): m is string => typeof m === "string").slice(0, 4).map((m) => str(m, 320)) : [];
  const images: { url: string; alt?: string }[] = [];
  if (Array.isArray(c.images)) {
    for (const item of c.images.slice(0, 4)) {
      const image = obj(item);
      const url = safeImageUrl(image.url);
      const alt = str(image.alt, 300);
      if (url) images.push(alt ? { url, alt } : { url });
    }
  }
  return {
    ...(images.length ? { images } : {}),
    authorName: str(c.authorName, 200),
    authorHandle: handle(c.authorHandle),
    text: str(c.text),
    ...(replyTo ? { replyTo } : {}),
    ...(reply ? { reply } : {}),
    ...(quote ? { quote } : {}),
    ...(media.length ? { media } : {}),
  };
}
