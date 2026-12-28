import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { localPulseAdapter } from "../../scripts/vite-pulse-adapter.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const repo = fileURLToPath(new URL("../..", import.meta.url));

/** Uses the repository's installed dependencies and current source; no Storybook or library build needed. */
export default defineConfig({
  root: here,
  base: "./",
  plugins: [react(), localPulseAdapter()],
  resolve: {
    alias: [
      { find: /^lena-view$/, replacement: `${repo}src/index.ts` },
      { find: /^lena-view\/chart$/, replacement: `${repo}src/chart/index.ts` },
      { find: /^lena-view\/data$/, replacement: `${repo}src/data/index.ts` },
      { find: /^lena-view\/styles\.css$/, replacement: `${repo}src/styles/lena.css` },
      { find: /^lena-view\/tokens\.css$/, replacement: `${repo}src/styles/lena-tokens.css` },
    ],
    dedupe: ["react", "react-dom"],
  },
  server: {
    host: "127.0.0.1",
    port: 5193,
    fs: { allow: [repo] },
  },
  preview: { host: "127.0.0.1", port: 5193 },
  build: { outDir: `${here}dist`, emptyOutDir: true },
});
