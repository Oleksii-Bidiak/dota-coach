import { describe, expect, it } from "vitest";

import { loadEnv, vendorCaps } from "./env";

/**
 * Defaults that are safety claims, not preferences. Each one here is something
 * the docs promise about a deployment nobody configured.
 */
describe("environment defaults", () => {
  it("leaves the capture scheduler OFF, so a parked deploy has no background traffic", () => {
    // SPEC-0036 §c.1: `off` means the timer is never registered at all, which
    // is what makes "no background vendor call can occur" true by default
    // rather than by an operator remembering.
    expect(loadEnv({}).CAPTURE_SCHEDULER).toBe("off");
  });

  it("accepts only the two scheduler modes", () => {
    expect(loadEnv({ CAPTURE_SCHEDULER: "daily" }).CAPTURE_SCHEDULER).toBe(
      "daily",
    );
    // A typo must not read as "on" — or as anything.
    expect(() => loadEnv({ CAPTURE_SCHEDULER: "hourly" })).toThrow();
  });

  it("caps each vendor at its own documented free tier", () => {
    // One shared scalar was the ADR-0012 defect: it let the budget permit more
    // OpenDota calls than the vendor will serve.
    expect(vendorCaps(loadEnv({}))).toEqual({
      stratz: 8000,
      opendota: 3000,
      // SPEC-0038. The GC cap is small on purpose: what it protects is a
      // bannable ACCOUNT, not a quota, and its real ceiling is deliberately
      // unmeasured because measuring a ceiling means spending the asset.
      steamgc: 12,
      steamapi: 30,
    });
  });

  it("refuses a vendor with no configured cap instead of treating it as unlimited", () => {
    // The whole point of assembling caps in one place (ADR-0012). A typo in a
    // vendor name must be a refusal, never silent unlimited spend — and with
    // a Steam account now among the resources, "unlimited" would mean an
    // unbounded number of password logons against a rate-limited service.
    const caps = vendorCaps(loadEnv({}));
    expect(Object.keys(caps).sort()).toEqual([
      "opendota",
      "steamapi",
      "steamgc",
      "stratz",
    ]);
    expect(caps).not.toHaveProperty("steam-gc");
  });

  it("sizes a drain tick at the corpus run cap", () => {
    // Also the `A` input of the SPEC-0036 §d capacity formula: raising it
    // raises MAX_ENTITLED, which is the one sanctioned lever.
    expect(loadEnv({}).CAPTURE_DAILY_CALL_CAP).toBe(1500);
    expect(loadEnv({}).CAPTURE_SCHEDULER_UTC_HOUR).toBe(4);
  });

  it("refuses a scheduler hour outside a day", () => {
    expect(() => loadEnv({ CAPTURE_SCHEDULER_UTC_HOUR: "24" })).toThrow();
  });
});
