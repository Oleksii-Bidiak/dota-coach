import { describe, expect, it } from "vitest";

import {
  createMemoryEntitlementStore,
  drainOrder,
  isEntitled,
  type CaptureEntitlement,
  type CapturePlan,
} from "./entitlementStore";

const NOW = Date.UTC(2026, 7, 3, 12, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

function entitlement(
  steamAccountId: number,
  plan: CapturePlan,
  overrides: Partial<CaptureEntitlement> = {},
): CaptureEntitlement {
  return {
    steamAccountId,
    plan,
    activeUntil: new Date(NOW + 30 * DAY),
    grantedAt: new Date(NOW - 30 * DAY),
    updatedAt: new Date(NOW - 30 * DAY),
    lastDrainedAt: null,
    ...overrides,
  };
}

describe("isEntitled", () => {
  it("is exactly 'the row has not expired' — nothing else grants capture", () => {
    expect(isEntitled(entitlement(1, "pro"), NOW)).toBe(true);
    expect(
      isEntitled(
        entitlement(1, "pro", { activeUntil: new Date(NOW - 1) }),
        NOW,
      ),
    ).toBe(false);
  });

  it("expires ON the boundary rather than a millisecond later", () => {
    const row = entitlement(1, "pro", { activeUntil: new Date(NOW) });
    expect(isEntitled(row, NOW)).toBe(false);
  });
});

describe("drainOrder", () => {
  it("puts paying plans before complimentary ones", () => {
    const order = drainOrder(
      [entitlement(1, "comp"), entitlement(2, "pro"), entitlement(3, "team")],
      NOW,
    );
    // Paying first; `pro` and `team` share one band, so the tiebreak decides
    // between them — the spec does not rank them against each other.
    expect(order.map((row) => row.steamAccountId)).toEqual([2, 3, 1]);
  });

  it("takes never-drained accounts before anyone else in their band", () => {
    const order = drainOrder(
      [
        entitlement(1, "pro", { lastDrainedAt: new Date(NOW - DAY) }),
        entitlement(2, "pro", { lastDrainedAt: null }),
        entitlement(3, "pro", { lastDrainedAt: new Date(NOW - 3 * DAY) }),
      ],
      NOW,
    );
    // A new subscriber must not queue behind everyone else on their first day;
    // after that, least-recently-drained first, so a budget stop cannot starve
    // the same tail account every single day.
    expect(order.map((row) => row.steamAccountId)).toEqual([2, 3, 1]);
  });

  it("drops expired rows — an expired row is history, not a promise", () => {
    const order = drainOrder(
      [
        entitlement(1, "pro", { activeUntil: new Date(NOW - DAY) }),
        entitlement(2, "pro"),
      ],
      NOW,
    );
    expect(order.map((row) => row.steamAccountId)).toEqual([2]);
  });

  it("is deterministic for rows that tie on everything", () => {
    const rows = [entitlement(9, "pro"), entitlement(4, "pro")];
    expect(drainOrder(rows, NOW).map((r) => r.steamAccountId)).toEqual([4, 9]);
    expect(
      drainOrder([...rows].reverse(), NOW).map((r) => r.steamAccountId),
    ).toEqual([4, 9]);
  });
});

describe("createMemoryEntitlementStore", () => {
  it("keeps grantedAt and the drain position across a renewal", async () => {
    const store = createMemoryEntitlementStore([
      entitlement(1, "pro", { lastDrainedAt: new Date(NOW - DAY) }),
    ]);

    const renewed = await store.upsert({
      steamAccountId: 1,
      plan: "team",
      activeUntil: new Date(NOW + 90 * DAY),
    });

    // A renewal that forgot where the drain had got to would send the account
    // back to the head of the queue on every renewal.
    expect(renewed.lastDrainedAt).toEqual(new Date(NOW - DAY));
    expect(renewed.grantedAt).toEqual(new Date(NOW - 30 * DAY));
    expect(renewed.plan).toBe("team");
  });

  it("reports whether a revoke actually removed anything", async () => {
    const store = createMemoryEntitlementStore([entitlement(1, "pro")]);
    expect(await store.remove(1)).toBe(true);
    expect(await store.remove(1)).toBe(false);
  });
});
