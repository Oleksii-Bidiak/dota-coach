import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Mirrors apps/web: jsdom, and `globals` purely so Testing Library registers
// its own afterEach(cleanup) (see .claude/rules/frontend.md).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
