import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { localPulseAdapter } from "./scripts/vite-pulse-adapter.ts";

export default defineConfig({
  plugins: [react(), localPulseAdapter()],
  server: {
    host: "127.0.0.1",
    port: 5190,
    strictPort: true,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "vendor-react",
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
