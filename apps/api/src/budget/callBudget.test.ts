import { describe, expect, it } from "vitest";

import {
  BudgetExhaustedError,
  UnknownVendorError,
  createMemoryCallBudget,
} from "./callBudget";

/**
 * `used()` decides whether a bulk run may touch the network at all and how far
 * it is trimmed (SPEC-0004) — it guards the interactive floor, so its
 * day-bucketing is worth pinning down.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const NOON = Date.UTC(2026, 6, 14, 12, 0, 0);

describe("createMemoryCallBudget", () => {
  it("reports 0 used before anything is spent — an empty counter is not a miss", async () => {
    const budget = createMemoryCallBudget(
      { stratz: 100, opendota: 100 },
      () => NOON,
    );
    expect(await budget.used("stratz")).toBe(0);
    expect(await budget.usage(7)).toEqual([]);
  });

  it("counts only the calls of the current UTC day", async () => {
    let now = NOON;
    const budget = createMemoryCallBudget(
      { stratz: 100, opendota: 100 },
      () => now,
    );

    await budget.consume("stratz");
    await budget.consume("stratz");
    expect(await budget.used("stratz")).toBe(2);

    // Quotas reset at midnight UTC — yesterday's calls must not count against
    // today's budget, or a run would refuse to start for no reason.
    now = NOON + DAY_MS;
    expect(await budget.used("stratz")).toBe(0);

    await budget.consume("stratz");
    expect(await budget.used("stratz")).toBe(1);

    const usage = await budget.usage(7);
    expect(usage).toEqual([
      { vendor: "stratz", day: "2026-07-15", calls: 1 },
      { vendor: "stratz", day: "2026-07-14", calls: 2 },
    ]);
  });

  it("a usage window means days, not rows (regression)", async () => {
    // Two vendors record one row each per day. `usage(7)` used to LIMIT by
    // ROWS, so it returned about three and a half days — silently, and
    // under-reporting spend, which is the dangerous direction for a quota.
    let now = NOON;
    const budget = createMemoryCallBudget(
      { stratz: 1000, opendota: 1000 },
      () => now,
    );
    for (let day = 0; day < 7; day += 1) {
      await budget.consume("stratz");
      await budget.consume("opendota");
      now += DAY_MS;
    }

    const usage = await budget.usage(7);

    expect(new Set(usage.map((row) => row.day)).size).toBe(7);
    expect(usage).toHaveLength(14);
  });

  it("drops days that fall outside the window", async () => {
    let now = NOON;
    const budget = createMemoryCallBudget(
      { stratz: 1000, opendota: 1000 },
      () => now,
    );
    await budget.consume("stratz");
    now += 10 * DAY_MS;
    await budget.consume("stratz");

    const usage = await budget.usage(7);

    expect(usage).toEqual([{ vendor: "stratz", day: "2026-07-24", calls: 1 }]);
  });

  it("counts each vendor separately", async () => {
    const budget = createMemoryCallBudget(
      { stratz: 100, opendota: 100 },
      () => NOON,
    );
    await budget.consume("stratz");
    await budget.consume("opendota");

    expect(await budget.used("stratz")).toBe(1);
    expect(await budget.used("opendota")).toBe(1);
  });

  it("refuses the call past the cap, and `used` never exceeds it", async () => {
    const budget = createMemoryCallBudget({ stratz: 2 }, () => NOON);
    await budget.consume("stratz");
    await budget.consume("stratz");

    await expect(budget.consume("stratz")).rejects.toBeInstanceOf(
      BudgetExhaustedError,
    );
    // The refused call was NOT made, so it must not be counted either.
    expect(await budget.used("stratz")).toBe(2);
  });
});

/**
 * The ADR-0012 defect, pinned (SPEC-0036 §b): one scalar for both vendors let
 * the budget permit more OpenDota calls than the vendor will serve. Reverting
 * `capFor` to a single shared number fails the first test here — the cheaper
 * vendor exhausts while the dearer one still has thousands left.
 */
describe("per-vendor caps", () => {
  it("exhausts the cheaper vendor while the dearer one still has room", async () => {
    const budget = createMemoryCallBudget(
      { stratz: 8000, opendota: 3 },
      () => NOON,
    );
    for (let call = 0; call < 3; call += 1) await budget.consume("opendota");

    await expect(budget.consume("opendota")).rejects.toBeInstanceOf(
      BudgetExhaustedError,
    );
    // The point of the fix: STRATZ is untouched by OpenDota running out.
    await budget.consume("stratz");
    expect(await budget.used("stratz")).toBe(1);
    expect(await budget.used("opendota")).toBe(3);
  });

  it("names the vendor's own cap in the refusal, not some shared number", async () => {
    const budget = createMemoryCallBudget({ opendota: 1 }, () => NOON);
    await budget.consume("opendota");

    await expect(budget.consume("opendota")).rejects.toThrow(/\(1\/1\)/);
  });

  it("refuses a vendor nobody configured — never treats it as unlimited", async () => {
    const budget = createMemoryCallBudget({ stratz: 10 }, () => NOON);

    await expect(budget.consume("stratz-typo")).rejects.toBeInstanceOf(
      UnknownVendorError,
    );
    // Neither consumed nor passed: no counter was moved on the way out.
    expect(await budget.used("stratz-typo")).toBe(0);
    expect(await budget.used("stratz")).toBe(0);
  });

  it("does not inherit a cap from Object.prototype", async () => {
    // `"toString" in caps` would be true for every caps object ever built.
    const budget = createMemoryCallBudget({ stratz: 10 }, () => NOON);
    await expect(budget.consume("toString")).rejects.toBeInstanceOf(
      UnknownVendorError,
    );
  });

  it("exposes the caps so a console can show a denominator", () => {
    const caps = { stratz: 8000, opendota: 3000 };
    expect(createMemoryCallBudget(caps, () => NOON).caps).toEqual(caps);
  });
});
