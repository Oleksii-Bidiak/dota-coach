import { describe, expect, it } from "vitest";

import { smokeRunProvesBinaryRuns } from "./goParserLauncher";

describe("smokeRunProvesBinaryRuns", () => {
  // Windows Smart App Control refuses freshly linked binaries of this repo,
  // and its verdict has already inverted once (2026-08-05: built binaries
  // blocked, `go run` fine; 2026-08-22: exactly the reverse). So the launch
  // mode is chosen by running the binary rather than by belief — and THIS
  // predicate is the choosing.

  it("accepts a run that printed the parser's own usage, despite a NON-ZERO exit", () => {
    // The regression that motivated extracting this. `--help` exits 2, so a
    // `status === 0` check rejects a perfectly working binary and falls back
    // forever — looking exactly like the policy still blocking.
    expect(
      smokeRunProvesBinaryRuns({
        stdout:
          "usage: replay-parser <file.dem|file.dem.bz2> --out positions.jsonl | --dump\n",
        stderr: "",
      }),
    ).toBe(true);
  });

  it("accepts usage printed on stderr", () => {
    expect(
      smokeRunProvesBinaryRuns({
        stdout: "",
        stderr: "usage: replay-parser ...",
      }),
    ).toBe(true);
  });

  it("rejects a launch that never started the process", () => {
    // What a blocked binary looks like: the spawn itself fails, so no output
    // of ours can exist.
    expect(
      smokeRunProvesBinaryRuns({
        error: new Error("An Application Control policy has blocked this file"),
        stdout: "",
        stderr: "",
      }),
    ).toBe(false);
  });

  it("rejects a run that produced no output of ours", () => {
    // A different binary, or one killed before it spoke. Silence is not proof.
    expect(smokeRunProvesBinaryRuns({ stdout: "", stderr: "" })).toBe(false);
  });

  it("rejects null streams rather than stringifying them into a match", () => {
    // `spawnSync` yields null streams when it cannot capture; `${null}` is
    // "null", which must not be coerced into looking like output.
    expect(smokeRunProvesBinaryRuns({ stdout: null, stderr: null })).toBe(
      false,
    );
  });
});
