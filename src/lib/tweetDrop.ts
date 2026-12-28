import { snowflakeToUnixSec } from "./tweetTime.ts";

export type DroppedTweet = {
  id: string;
  url: string;
  timeSec: number;
  text: string;
};

const HOSTS = new Set([
  "x.com", "www.x.com", "mobile.x.com",
  "twitter.com", "www.twitter.com", "mobile.twitter.com",
]);

function parseUrl(candidate: string): Omit<DroppedTweet, "text"> | null {
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password || !HOSTS.has(url.hostname.toLowerCase())) return null;
    const match = url.pathname.match(/^\/(?:i\/web|i|[^/]+)\/status(?:es)?\/(\d{5,25})(?:\/|$)/);
    if (!match) return null;
    const id = match[1]!;
    const timeSec = snowflakeToUnixSec(id);
    if (!Number.isFinite(timeSec)) return null;
    const user = url.pathname.split("/")[1] || "i";
    return {
      id,
      url: `https://x.com/${user === "i" ? "i/web" : user}/status/${id}`,
      timeSec,
    };
  } catch {
    return null;
  }
}

function findTweet(text: string): Omit<DroppedTweet, "text"> | null {
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/gi)) {
    const found = parseUrl(match[0].replace(/[),.;]+$/, ""));
    if (found) return found;
  }
  const bare = text.trim();
  if (/^\d{15,25}$/.test(bare)) {
    const timeSec = snowflakeToUnixSec(bare);
    if (Number.isFinite(timeSec)) {
      return { id: bare, url: `https://x.com/i/web/status/${bare}`, timeSec };
    }
  }
  return null;
}

export function readDroppedTweet(data: Pick<DataTransfer, "getData">): DroppedTweet | null {
  const uris = data.getData("text/uri-list").slice(0, 20000);
  const plain = data.getData("text/plain").slice(0, 20000);
  const html = data.getData("text/html").slice(0, 100000);
  let htmlText = "";
  let htmlTweet: Omit<DroppedTweet, "text"> | null = null;

  if (html && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(html, "text/html");
    for (const el of doc.querySelectorAll("script, style")) el.remove();
    for (const anchor of doc.querySelectorAll("a[href]")) {
      htmlTweet = parseUrl(anchor.getAttribute("href") ?? "");
      if (htmlTweet) break;
    }
    htmlText = (doc.body?.textContent ?? "").trim();
  } else if (html) {
    htmlTweet = findTweet(html.replaceAll("&amp;", "&"));
    htmlText = html.replace(/<[^>]*>/g, " ").trim();
  }

  const tweet = findTweet(uris) ?? findTweet(plain) ?? htmlTweet;
  if (!tweet) return null;

  const clean = (value: string) =>
    value
      .replace(/(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x|twitter)\.com\/[^\s<>"']+/gi, (link) => {
        const candidate = /^https?:\/\//i.test(link) ? link : `https://${link}`;
        return parseUrl(candidate.replace(/[),.;]+$/, ""))?.id === tweet.id ? "" : link;
      })
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  let text = clean(plain) || clean(htmlText);
  if (text === tweet.id) text = "";
  return { ...tweet, text: text.slice(0, 280) || "Tweet pin" };
}
