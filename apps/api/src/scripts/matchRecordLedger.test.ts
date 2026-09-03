import { describe, expect, it } from "vitest";

import {
  buildLedgerRow,
  countPresence,
  FIELD_SPECS,
  type FieldSpec,
  type LedgerRow,
  type PresenceMatch,
} from "./matchRecordLedger";

/**
 * Task 1 (07-01) — the pure row-shaping function, exercised without a
 * database: three synthetic matches, one where a field is on all ten rows,
 * one where it is on none, one where it is on three.
 */

const ALL_TEN: PresenceMatch = { players: Array(10).fill(true) };
const NONE: PresenceMatch = { players: Array(10).fill(false) };
const THREE_OF_TEN: PresenceMatch = {
  players: [true, true, true, false, false, false, false, false, false, false],
};

const SPEC: FieldSpec = {
  field: "graphNetWorth",
  source: "matchMetadataPlayers",
  floor: true,
  pin: null,
  d04Claim: "nor-game-overall",
};

const EXPECTED_KEYS = [
  "d04Claim",
  "field",
  "floor",
  "matchesRead",
  "matchesWithField",
  "pin",
  "playerRowsRead",
  "playerRowsWithField",
  "source",
].sort();

describe("countPresence", () => {
  it("counts matches and player rows across an all-ten / none / partial fixture", () => {
    const counts = countPresence([ALL_TEN, NONE, THREE_OF_TEN]);

    expect(counts).toEqual({
      matchesWithField: 2, // ALL_TEN and THREE_OF_TEN each have >= 1 present row
      matchesRead: 3,
      playerRowsWithField: 13, // 10 + 0 + 3
      playerRowsRead: 30, // 3 matches * 10 rows
    });
  });

  it("returns all zeroes for an empty population", () => {
    expect(countPresence([])).toEqual({
      matchesWithField: 0,
      matchesRead: 0,
      playerRowsWithField: 0,
      playerRowsRead: 0,
    });
  });
});

describe("buildLedgerRow", () => {
  it("returns a row with exactly the nine documented keys", () => {
    const counts = countPresence([ALL_TEN, NONE, THREE_OF_TEN]);
    const row = buildLedgerRow(SPEC, counts);

    expect(Object.keys(row).sort()).toEqual(EXPECTED_KEYS);
  });

  it("carries the spec metadata verbatim alongside the measured counts", () => {
    const counts = countPresence([ALL_TEN]);
    const row: LedgerRow = buildLedgerRow(SPEC, counts);

    expect(row.field).toBe("graphNetWorth");
    expect(row.source).toBe("matchMetadataPlayers");
    expect(row.floor).toBe(true);
    expect(row.pin).toBeNull();
    expect(row.d04Claim).toBe("nor-game-overall");
    expect(row.matchesWithField).toBe(1);
    expect(row.matchesRead).toBe(1);
    expect(row.playerRowsWithField).toBe(10);
    expect(row.playerRowsRead).toBe(10);
  });

  it("never emits a fraction between 0 and 1 exclusive — pairs stay pairs, never a ratio", () => {
    const counts = countPresence([ALL_TEN, NONE, THREE_OF_TEN]);
    const row = buildLedgerRow(SPEC, counts);

    for (const value of Object.values(row)) {
      if (typeof value !== "number") continue;
      expect(value > 0 && value < 1).toBe(false);
    }
  });
});

describe("FIELD_SPECS", () => {
  it("marks exactly two fields as pinned — goldLostSteps and resourceSamples", () => {
    const pinned = FIELD_SPECS.filter((spec) => spec.pin !== null)
      .map((spec) => spec.field)
      .sort();

    expect(pinned).toEqual(["goldLostSteps", "resourceSamples"]);
  });

  it("marks every vendor-cache field as floor (D-05: the parity floor)", () => {
    const vendorCacheSpecs = FIELD_SPECS.filter(
      (spec) => spec.source === "vendor-cache",
    );

    expect(vendorCacheSpecs.length).toBeGreaterThan(0);
    for (const spec of vendorCacheSpecs) {
      expect(spec.floor).toBe(true);
    }
  });

  it("has no duplicate (field, source) pair", () => {
    const seen = new Set<string>();
    for (const spec of FIELD_SPECS) {
      const key = `${spec.source}::${spec.field}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });
});
