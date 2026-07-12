import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// A dedicated vitest config: without it, bare `vitest run` would auto-load
// vite.config.ts and drag the @tailwindcss/vite plugin + dev proxy into the
// test pipeline. The react() plugin must be re-declared here.
export default defineConfig({
  plugins: [react()],
  test: { environment: "jsdom" },
});
