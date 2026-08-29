import { describe, expect, it } from "vitest";

import {
  DAMAGE_TYPE_LIVE_PATCH,
  DAMAGE_TYPE_TABLE,
  damageTypeName,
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

  it("does not require a reason string on an unnamed entry beyond the floor", () => {
    // Unnamed entries still need a NON-EMPTY reason (never absent, per D-06) —
    // this only proves the bar for an unnamed entry is lower than a named one.
    const mutated: DamageTypeEntry[] = DAMAGE_TYPE_TABLE.map((entry) =>
      entry.value === 2 ? { ...entry, authority: "undecidable, n<20" } : entry,
    );
    expect(() => validateDamageTypeTable(mutated)).not.toThrow();
  });

  it("still fails when an UNNAMED entry's reason is empty", () => {
    const mutated: DamageTypeEntry[] = DAMAGE_TYPE_TABLE.map((entry) =>
      entry.value === 2 ? { ...entry, authority: "" } : entry,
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

  it("leaves magical (2) unnamed — D2 undecidable below its sample floor", () => {
    expect(damageTypeName(2)).toBeUndefined();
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
