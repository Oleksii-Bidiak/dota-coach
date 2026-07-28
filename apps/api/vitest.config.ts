import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Test FILES run one at a time. Several suites here talk to the same dev
    // database, and vitest's default is to run files in parallel — so one
    // file's cleanup truncated another file's fixtures mid-assertion. Shared
    // mutable state and parallel files do not mix, and namespacing every
    // table by test file would be a lot of ceremony to keep a few seconds.
    fileParallelism: false,
  },
});
