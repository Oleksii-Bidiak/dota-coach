import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The same sizing the SPEC-0070 filler gave apps/api and apps/web, for
    // the same measured reason: the golden-capture suites read multi-MB real
    // payloads, and under turbo's parallel packages a 5 s default tips a test
    // whose honest runtime is ~5 s (measured 2026-08-16 on
    // reconstruction.golden.test.ts). Not a retry — a genuine hang still
    // fails, at 30 s.
    testTimeout: 30_000,
  },
});
