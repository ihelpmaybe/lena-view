import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

const root = fileURLToPath(new URL(".", import.meta.url));

/** Library build — npm-installable ES modules under dist/lib */
export default defineConfig({
  plugins: [
    react(),
    dts({
      tsconfigPath: resolve(root, "tsconfig.lib.json"),
      outDir: "dist/lib",
      entryRoot: resolve(root, "src"),
      include: ["src/**/*.ts", "src/**/*.tsx"],
      exclude: [
        "src/main.tsx",
        "src/App.tsx",
        "src/feeds/recordedHttpFeed.ts",
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
      ],
      beforeWriteFile(filePath, content) {
        return {
          filePath,
          content: content
            .replace(/(from\s+["'](?:\.\.?\/[^"']+))\.tsx?(["'])/g, "$1$2")
            .replace(/(import\(\s*["'](?:\.\.?\/[^"']+))\.tsx?(["']\s*\))/g, "$1$2"),
        };
      },
    }),
  ],
  build: {
    outDir: "dist/lib",
    emptyOutDir: true,
    lib: {
      entry: {
        index: resolve(root, "src/index.ts"),
        chart: resolve(root, "src/chart/index.ts"),
        data: resolve(root, "src/data/index.ts"),
        components: resolve(root, "src/components/index.ts"),
      },
      formats: ["es"],
    },
    rolldownOptions: {
      external: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "lightweight-charts",
      ],
      output: {
        codeSplitting: true,
      },
    },
    copyPublicDir: false,
  },
});
