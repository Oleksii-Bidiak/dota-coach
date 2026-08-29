import { describe, expect, it } from "vitest";

import type { MechanicFacts, MechanicSnapshot } from "@dotacoach/core";

import {
  DAMAGE_TYPE_LIVE_PATCH,
  DAMAGE_TYPE_TABLE,
  damageTypeName,
  listedValueForTier,
  tieredItemWitnesses,
  validateDamageTypeTable,
  type DamageTypeEntry,
} from "./damageTypeTable";

/**
 * SPEC-0093 Claim D. The acceptance criterion is "tests fail on an
 * unstamped or unauthored entry" — which requires proving the validator can
 * actually fail, not merely that the shipped table happens to pass it.
 */

describe("validateDamageTypeTable", () => {
  it("passes on the shipped table", () => {
    expect(() => validateDamageTypeTable()).not.toThrow();
  });

  it("fails on an entry with no patch stamp", () => {
    const mutated: DamageTypeEntry[] = DAMAGE_TYPE_TABLE.map((entry) =>
      entry.value === 0 ? { ...entry, patch: "" } : entry,
    );
    expect(() => validateDamageTypeTable(mutated)).toThrow(/patch stamp/);
  });

  it("fails on a named entry with no authority", () => {
    const mutated: DamageTypeEntry[] = DAMAGE_TYPE_TABLE.map((entry) =>
      entry.value === 1 ? { ...entry, authority: "" } : entry,
    );
    expect(() => validateDamageTypeTable(mutated)).toThrow(/authority/);
  });

  it("fails on a named entry whose authority is a placeholder", () => {
    const mutated: DamageTypeEntry[] = DAMAGE_TYPE_TABLE.map((entry) =>
      entry.value === 1 ? { ...entry, authority: "not a real reason" } : entry,
    );
    expect(() => validateDamageTypeTable(mutated)).toThrow(/mechanical reason/);
  });

  it("does not require a mechanical-reason-length reason on an unnamed entry", () => {
    // Unnamed entries still need a NON-EMPTY reason (never absent, per D-06) —
    // this only proves the bar for an unnamed entry is lower than a named one.
    // Value 4 (still unnamed after 01.4-11 — value 2 is now NAMED, see below).
    const mutated: DamageTypeEntry[] = DAMAGE_TYPE_TABLE.map((entry) =>
      entry.value === 4
        ? { ...entry, authority: "disqualified, n<99%" }
        : entry,
    );
    expect(() => validateDamageTypeTable(mutated)).not.toThrow();
  });

  it("still fails when an UNNAMED entry's reason is empty", () => {
    const mutated: DamageTypeEntry[] = DAMAGE_TYPE_TABLE.map((entry) =>
      entry.value === 4 ? { ...entry, authority: "" } : entry,
    );
    expect(() => validateDamageTypeTable(mutated)).toThrow(/authority/);
  });
});

describe("DAMAGE_TYPE_TABLE", () => {
  it("carries one entry per observed damageType value — none absent", () => {
    const values = DAMAGE_TYPE_TABLE.map((e) => e.value).sort((a, b) => a - b);
    expect(values).toEqual([0, 1, 2, 4]);
  });

  it("names physical (1) via SPEC-0093's D1 pin, not a corpus percentage", () => {
    expect(damageTypeName(1)).toBe("physical");
    const entry = DAMAGE_TYPE_TABLE.find((e) => e.value === 1);
    expect(entry?.authority).toMatch(/no named Dota mechanic/i);
  });

  it("carries type 0 over from SPEC-0092's vanish leg, not re-derived", () => {
    expect(damageTypeName(0)).toBe("pure/reflected");
    const entry = DAMAGE_TYPE_TABLE.find((e) => e.value === 0);
    expect(entry?.source).toMatch(/SPEC-0092/);
  });

  it("names magical (2) via D2's CORRECTED witness (01.4-11) — all five Dagon tiers, not just the base name", () => {
    expect(damageTypeName(2)).toBe("magical");
    const entry = DAMAGE_TYPE_TABLE.find((e) => e.value === 2);
    expect(entry?.authority).toMatch(/five-tier family/i);
    expect(entry?.authority).toMatch(/86\/86/);
  });

  it("leaves value 4 unnamed — D3 disqualified, MIXED evidence", () => {
    expect(damageTypeName(4)).toBeUndefined();
  });

  it("returns undefined for a value never observed at all", () => {
    expect(damageTypeName(99)).toBeUndefined();
  });

  it("stamps every entry with the patch it was checked on", () => {
    for (const entry of DAMAGE_TYPE_TABLE) {
      expect(entry.patch.length).toBeGreaterThan(0);
    }
  });
});

describe("DAMAGE_TYPE_LIVE_PATCH", () => {
  it("matches every entry's recorded patch as of authoring time", () => {
    // A deliberate tripwire, not a defect: if the live snapshot's patch ever
    // diverges from what every entry above was checked on, this SHOULD fail —
    // that failure is the "this constant is due for re-verification" signal.
    for (const entry of DAMAGE_TYPE_TABLE) {
      expect(entry.patch).toBe(DAMAGE_TYPE_LIVE_PATCH);
    }
  });
});

/**
 * 01.4-11 Task 1's own regression: a fixture snapshot with a KNOWN tier
 * count, so a witness function that silently matches FEWER rows than the
 * mechanic covers is caught here — the exact defect class 01.4-10's D2 leg
 * fell into (named `item_dagon` in plan text, matched literally, missed
 * four sibling tiers, 16 of 86 true events = 18.6% counted).
 */
function tieredItem(name: string, damage: readonly number[]): MechanicFacts {
  return {
    id: name.length, // any distinct id — irrelevant to the function under test
    name,
    desc: "fixture",
    behavior: 8,
    immunity: 0,
    dispellable: 0,
    specialValues: { damage },
  };
}

function snapshotOf(items: readonly MechanicFacts[]): MechanicSnapshot {
  return {
    patch: "7.41e",
    takenAt: "2026-08-29",
    abilities: {},
    items: Object.fromEntries(items.map((item, i) => [i, item])),
  };
}

describe("tieredItemWitnesses", () => {
  it("finds all five Dagon tiers (fixture mirrors the shipped snapshot's own shape) — not just the base name", () => {
    const witnesses = tieredItemWitnesses(dagonFixtureSnapshot(), "item_dagon");
    expect(witnesses.map((w) => w.name)).toEqual([
      "item_dagon",
      "item_dagon_2",
      "item_dagon_3",
      "item_dagon_4",
      "item_dagon_5",
    ]);
    expect(witnesses.map((w) => w.tier)).toEqual([1, 2, 3, 4, 5]);
  });

  it("REGRESSION: a synthetic 3-tier family returns all 3 witnesses, not 1 — the exact defect this plan fixes", () => {
    const snapshot = snapshotOf([
      tieredItem("item_fake_nuke", [100, 200, 300]),
      tieredItem("item_fake_nuke_2", [100, 200, 300]),
      tieredItem("item_fake_nuke_3", [100, 200, 300]),
      // A DIFFERENT item that merely shares a prefix must NOT be swept in.
      tieredItem("item_fake_nuke_recipe", [0]),
    ]);
    const witnesses = tieredItemWitnesses(snapshot, "item_fake_nuke");
    // A witness list of length 1 here (matching only "item_fake_nuke" itself,
    // the way 01.4-10's literal-string query did for item_dagon) is exactly
    // the silent-undercount bug this test exists to catch.
    expect(witnesses.length).toBe(3);
    expect(witnesses.map((w) => w.name)).toEqual([
      "item_fake_nuke",
      "item_fake_nuke_2",
      "item_fake_nuke_3",
    ]);
  });

  it("does not match a sibling item that merely shares a text prefix", () => {
    const snapshot = snapshotOf([
      tieredItem("item_dagon", [400]),
      tieredItem("item_dagonlike_trinket", [1]),
    ]);
    expect(
      tieredItemWitnesses(snapshot, "item_dagon").map((w) => w.name),
    ).toEqual(["item_dagon"]);
  });

  it("returns an empty list for a base name with no tiers in the snapshot", () => {
    const snapshot = snapshotOf([tieredItem("item_unrelated", [1])]);
    expect(tieredItemWitnesses(snapshot, "item_dagon")).toEqual([]);
  });
});

describe("listedValueForTier", () => {
  it("reads the value at the tier's own index — tier 1 = index 0", () => {
    const snapshot = snapshotOf([
      tieredItem("item_fake_nuke", [400, 500, 600]),
      tieredItem("item_fake_nuke_2", [400, 500, 600]),
      tieredItem("item_fake_nuke_3", [400, 500, 600]),
    ]);
    expect(
      listedValueForTier(
        snapshot,
        { name: "item_fake_nuke", tier: 1 },
        "damage",
      ),
    ).toBe(400);
    expect(
      listedValueForTier(
        snapshot,
        { name: "item_fake_nuke_2", tier: 2 },
        "damage",
      ),
    ).toBe(500);
    expect(
      listedValueForTier(
        snapshot,
        { name: "item_fake_nuke_3", tier: 3 },
        "damage",
      ),
    ).toBe(600);
  });

  it("returns undefined for a special value key the item does not carry", () => {
    const snapshot = snapshotOf([tieredItem("item_fake_nuke", [400])]);
    expect(
      listedValueForTier(
        snapshot,
        { name: "item_fake_nuke", tier: 1 },
        "mana_cost",
      ),
    ).toBeUndefined();
  });
});

/**
 * Mirrors the SHAPE of the five real `item_dagon*` entries in
 * `data/mechanics-snapshot.json` (all five carry the identical
 * `[400,500,600,700,800]` array, confirmed 2026-08-29) without reading the
 * live file — keeps this test independent of the datafeed snapshot's own
 * content so it cannot pass or fail because of an unrelated data refresh.
 */
function dagonFixtureSnapshot(): MechanicSnapshot {
  return snapshotOf([
    tieredItem("item_dagon", [400, 500, 600, 700, 800]),
    tieredItem("item_dagon_2", [400, 500, 600, 700, 800]),
    tieredItem("item_dagon_3", [400, 500, 600, 700, 800]),
    tieredItem("item_dagon_4", [400, 500, 600, 700, 800]),
    tieredItem("item_dagon_5", [400, 500, 600, 700, 800]),
  ]);
}
