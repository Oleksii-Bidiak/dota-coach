import { describe, expect, it, vi } from "vitest";

import { runWithRetries } from "./replayParse";

/**
 * The retry exists for a failure the machine produces at random — Windows
 * Application Control refusing a freshly linked binary — so it cannot be
 * exercised through a real parser. These tests are the only place its
 * behaviour is pinned.
 */
describe("runWithRetries", () => {
  it("returns the first success without spending another attempt", async () => {
    const attempt = vi.fn().mockResolvedValue("parsed");

    await expect(runWithRetries(3, attempt)).resolves.toBe("parsed");
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("survives a launch that fails once — the case that cost six replays", async () => {
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(new Error("replay-parser exited 3221225794"))
      .mockResolvedValue("parsed");
    const log = vi.fn();

    await expect(runWithRetries(3, attempt, log)).resolves.toBe("parsed");
    expect(attempt).toHaveBeenCalledTimes(2);
    // The operator has to be able to tell a flaky launch from a clean run:
    // silent retries would hide a machine that refuses every second spawn.
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("attempt 1/3 failed"),
    );
  });

  it("rethrows the LAST failure once the attempts are spent", async () => {
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(new Error("first"))
      .mockRejectedValueOnce(new Error("second"))
      .mockRejectedValue(new Error("third"));

    await expect(runWithRetries(3, attempt)).rejects.toThrow("third");
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it("does not log after the final attempt — there is nothing left to retry", async () => {
    const log = vi.fn();

    await expect(
      runWithRetries(2, () => Promise.reject(new Error("boom")), log),
    ).rejects.toThrow("boom");
    expect(log).toHaveBeenCalledTimes(1);
  });
});
