import { createHttpBarFeed, type BarFeed } from "lena-view";
import { demoBars } from "./common";

export const feedData = {
  "ALPHA|1H": demoBars(100, 1, 3600),
  "ALPHA|1D": demoBars(100, 2, 86400),
  "BETA|1H": demoBars(250, 3, 3600),
  "BETA|1D": demoBars(250, 4, 86400),
};

/** Simulates an HTTP JSON endpoint locally. In a host app, use createHttpBarFeed(baseUrl). */
const localHttpFeed = createHttpBarFeed("http://localhost", {
  fetch: async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const symbol = url.searchParams.get("symbol") ?? "";
    const interval = url.searchParams.get("interval") ?? "";
    if (symbol === "EMPTY") return Response.json({ bars: [] });
    const rows = (feedData as Record<string, typeof feedData["ALPHA|1H"]>)[`${symbol}|${interval}`];
    if (!rows) return new Response(null, { status: 404 });
    return Response.json({ bars: rows });
  },
});

export const jsonFeed: BarFeed = async (request) => {
  request.signal?.throwIfAborted();
  if (request.symbol === "ERROR") throw new Error("The example feed could not load this symbol.");
  return localHttpFeed(request);
};
