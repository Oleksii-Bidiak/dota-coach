import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// A dedicated vitest config: without it, bare `vitest run` would auto-load
// vite.config.ts and drag the @tailwindcss/vite plugin + dev proxy into the
// test pipeline. The react() plugin must be re-declared here.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    // `globals` is what turns on Testing Library's own afterEach(cleanup);
    // without it every component test had to declare one, and four of them
    // did, comment and all.
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    // Same reasoning as apps/api (the BACKLOG flaky-timeout filler, closed
    // 2026-08-15): `SteamIdForm.test.tsx` was the other measured victim of
    // the 5 s default under a parallel turbo run. Not a retry — a hang still
    // fails, at 30 s.
    testTimeout: 30_000,
  },
});
