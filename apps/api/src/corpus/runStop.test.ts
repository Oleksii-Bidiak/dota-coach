import { describe, expect, it, vi } from "vitest";

import { BudgetExhaustedError } from "../budget/callBudget";
import { MaxCallsReachedError } from "./meteredFetch";
import { stopOrThrow } from "./runStop";

// The direct test of the shared classification: before the extraction only
// ingest.ts asserted the budget branch end-to-end — highMmrIngest and
// playbackCapture shipped it untested in their own copies.
describe("stopOrThrow", () => {
  const summary = { fetched: 3, skipped: 1 };

  it("classifies the per-run call ceiling as a clean stop and logs it", () => {
    const log = vi.fn();
    const stopped = stopOrThrow(new MaxCallsReachedError(2), summary, log);
    expect(stopped).toEqual({ ...summary, stoppedEarly: "max-calls" });
    expect(log).toHaveBeenCalledOnce();
  });

  it("classifies the exhausted daily budget as a clean stop and logs it", () => {
    const log = vi.fn();
    const stopped = stopOrThrow(
      new BudgetExhaustedError("stratz", 8000),
      summary,
      log,
    );
    expect(stopped).toEqual({ ...summary, stoppedEarly: "budget" });
    expect(log).toHaveBeenCalledOnce();
  });

  it("rethrows anything else untouched and logs nothing", () => {
    const log = vi.fn();
    const error = new Error("connection reset");
    expect(() => stopOrThrow(error, summary, log)).toThrow(error);
    expect(log).not.toHaveBeenCalled();
  });
});
