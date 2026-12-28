import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function launchTestBrowser() {
  const { chromium } = await import("playwright");
  const failures = [];
  const requested = process.env.LENA_BROWSER_CHANNEL;
  const options = requested
    ? [{ headless: true, channel: requested }]
    : [
        { headless: true },
        { headless: true, channel: "msedge" },
        { headless: true, channel: "chrome" },
      ];
  for (const option of options) {
    try {
      return await chromium.launch(option);
    } catch (error) {
      failures.push(`${option.channel || "chromium"}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  throw new Error(`Could not launch a test browser.\n${failures.join("\n")}`);
}

export async function startTestServer(mode = "dev", outDir) {
  const { createServer, preview } = await import("vite");
  const common = {
    root,
    configFile: path.join(root, "vite.config.ts"),
    logLevel: "error",
  };
  if (mode === "production") {
    const server = await preview({
      ...common,
      ...(outDir ? { build: { outDir } } : {}),
      preview: { host: "127.0.0.1", port: 0, strictPort: false },
    });
    const address = server.httpServer.address();
    return {
      url: `http://127.0.0.1:${address.port}/`,
      close: () => new Promise((resolve, reject) => {
        server.httpServer.close((error) => (error ? reject(error) : resolve()));
        server.httpServer.closeAllConnections?.();
      }),
    };
  }
  const server = await createServer({
    ...common,
    server: { host: "127.0.0.1", port: 0, strictPort: false },
  });
  await server.listen();
  const address = server.httpServer.address();
  return {
    url: `http://127.0.0.1:${address.port}/`,
    close: () => server.close(),
  };
}

export async function ensureTestServer(explicitUrl) {
  const url = explicitUrl || "http://127.0.0.1:5190/";
  try {
    await fetch(url, { signal: AbortSignal.timeout(2000) });
    return { url, close: async () => {} };
  } catch (error) {
    if (explicitUrl) throw error;
    return startTestServer("dev");
  }
}
