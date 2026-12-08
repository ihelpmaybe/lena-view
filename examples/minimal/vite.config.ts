import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Minimal embed host — consumes built `dist/lib` from parent via `file:../..`. */
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5192,
    strictPort: true,
  },
});