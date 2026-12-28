import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** Connect local Vite apps to the separate adapter without loading it at startup. */
export function localPulseAdapter(): Plugin {
  const adapter = fileURLToPath(new URL("../packages/pulsechain/src/index.ts", import.meta.url)).replaceAll("\\", "/");
  return {
    name: "lena-local-pulse-adapter",
    enforce: "pre",
    transform(code, id) {
      const path = id.split("?")[0].replaceAll("\\", "/");
      if (!path.endsWith("/src/feeds/pulse.ts")) return null;
      const marker = "const localPulseLoader: PulseAdapterLoader | null = null;";
      if (!code.includes(marker)) {
        throw new Error("Pulse adapter loader marker missing in src/feeds/pulse.ts");
      }
      return {
        code: code.replace(
          marker,
          `const localPulseLoader: PulseAdapterLoader | null = async () => (await import(${JSON.stringify(adapter)})).createDexCandleBarFeed;`,
        ),
        map: null,
      };
    },
  };
}
