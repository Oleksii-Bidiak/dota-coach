import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Test FILES run one at a time. Several suites here talk to the same dev
    // database, and vitest's default is to run files in parallel — so one
    // file's cleanup truncated another file's fixtures mid-assertion. Shared
    // mutable state and parallel files do not mix, and namespacing every
    // table by test file would be a lot of ceremony to keep a few seconds.
    fileParallelism: false,
    // Sized from measured runtimes, not a retry (the BACKLOG filler, closed
    // 2026-08-15): vitest's 5 s default governed tests whose real runtime is
    // 3–12 s (`ingest.test.ts`, DB-backed suites), and turbo running six
    // packages in parallel — or an operator probe on the same machine — is
    // enough to tip them. A red suite that means nothing teaches a session
    // to ignore the gate; a genuine hang still fails, at 30 s.
    testTimeout: 30_000,
  },
});
