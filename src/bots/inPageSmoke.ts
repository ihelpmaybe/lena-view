/**
 * In-page DOM crawl belongs with CLI bots, not the product bundle.
 * Use `bots/smoke-ui.mjs` (Playwright optional) or a future `bots/` helper.
 * This stub exists so old imports fail closed without shipping UI chrome.
 */
export async function runInPageSmoke(): Promise<{ fail: number }> {
  console.warn(
    "[lena] in-page smoker is not part of the desk UI — run npm run smoke:ui",
  );
  return { fail: 0 };
}
