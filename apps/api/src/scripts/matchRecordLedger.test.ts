import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import {
  buildLedgerRow,
  countPresence,
  FIELD_SPECS,
  isThresholdGoverned,
  scanLivePins,
  specsWithLivePins,
  type FieldSpec,
  type LedgerRow,
  type PresenceMatch,
} from "./matchRecordLedger";

const here = dirname(fileURLToPath(import.meta.url));
const REAL_CORPUS_DIR = resolve(here, "../corpus");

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
  it("carries pin: null on every row until merged with a live scan — the ledger is computed, not hand-written", () => {
    // 07-01 Task 3 founder ruling (2026-09-04): pins are no longer hardcoded
    // literals on RAW_SPECS. FIELD_SPECS itself stays pin-free; only
    // `specsWithLivePins` attaches real pin paths, from the live gate files.
    for (const spec of FIELD_SPECS) {
      expect(spec.pin).toBeNull();
    }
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

describe("scanLivePins", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeFixtureDir(files: Record<string, string>): string {
    const dir = mkdtempSync(join(tmpdir(), "scan-live-pins-"));
    tempDirs.push(dir);
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(join(dir, name), content, "utf8");
    }
    return dir;
  }

  it('extracts the single-stream shape (const PAYLOAD_KEY = "...";)', () => {
    const dir = makeFixtureDir({
      "widgetHasNoConsumer.test.ts": `
        const READER = "readDerivedWidget";
        const PAYLOAD_KEY = "widget";
      `,
    });

    const pins = scanLivePins(dir);

    expect(pins.get("widget")).toBe(
      "apps/api/src/corpus/widgetHasNoConsumer.test.ts",
    );
  });

  it("extracts every payloadKey from the multi-stream STREAMS-array shape", () => {
    const dir = makeFixtureDir({
      "manyStreamsHasNoConsumer.test.ts": `
        const STREAMS = [
          { name: "alpha", reader: "readDerivedAlpha", payloadKey: "alpha" },
          { name: "beta", reader: "readDerivedBeta", payloadKey: "beta" },
        ] as const;
      `,
    });

    const pins = scanLivePins(dir);

    expect(pins.get("alpha")).toBe(
      "apps/api/src/corpus/manyStreamsHasNoConsumer.test.ts",
    );
    expect(pins.get("beta")).toBe(
      "apps/api/src/corpus/manyStreamsHasNoConsumer.test.ts",
    );
  });

  it("ignores files that do not end in HasNoConsumer.test.ts", () => {
    const dir = makeFixtureDir({
      "notAPin.test.ts": `const PAYLOAD_KEY = "shouldNotAppear";`,
    });

    const pins = scanLivePins(dir);

    expect(pins.size).toBe(0);
  });

  it("first file found wins deterministically on a collision, never throws", () => {
    const dir = makeFixtureDir({
      "aHasNoConsumer.test.ts": `const PAYLOAD_KEY = "shared";`,
      "bHasNoConsumer.test.ts": `const PAYLOAD_KEY = "shared";`,
    });

    const pins = scanLivePins(dir);

    // readdirSync + .sort() is alphabetical, so "a..." is scanned first.
    expect(pins.get("shared")).toBe(
      "apps/api/src/corpus/aHasNoConsumer.test.ts",
    );
  });

  it("against the REAL corpus dir: exactly five of the eight Family-3 stream fields are pinned today", () => {
    // 07-01 Task 3 (2026-09-04): after retiring goldLostHasNoConsumer.test.ts,
    // the live gate is resourceSampleHasNoConsumer.test.ts's own STREAMS
    // array — this is the founder-verified count from that same sitting.
    const pins = scanLivePins(REAL_CORPUS_DIR);
    const streamFields = [
      "itemPurchases",
      "heroDeaths",
      "buybacks",
      "abilityCasts",
      "itemStates",
      "goldLostSteps",
      "resourceSamples",
      "playerStats",
    ] as const;

    const pinned = streamFields.filter((field) => pins.has(field)).sort();

    expect(pinned).toEqual(
      [
        "abilityCasts",
        "buybacks",
        "itemStates",
        "playerStats",
        "resourceSamples",
      ].sort(),
    );
    expect(pins.get("goldLostSteps")).toBeUndefined();
    expect(pins.get("itemPurchases")).toBeUndefined();
    expect(pins.get("heroDeaths")).toBeUndefined();
  });
});

describe("specsWithLivePins", () => {
  it("attaches a pin to a matching stream-family spec, leaves vendor-cache/matchMetadataPlayers untouched", () => {
    const specs: readonly FieldSpec[] = [
      {
        field: "resourceSamples",
        source: "resourceSamples",
        floor: false,
        pin: null,
        d04Claim: null,
      },
      {
        field: "kills",
        source: "vendor-cache",
        floor: true,
        pin: null,
        d04Claim: null,
      },
      {
        field: "farmScore",
        source: "matchMetadataPlayers",
        floor: false,
        pin: null,
        d04Claim: null,
      },
    ];
    const livePins = new Map([
      ["resourceSamples", "apps/api/src/corpus/fake.test.ts"],
      // A field name collision with a non-stream source must never leak in —
      // this key should be ignored for the vendor-cache/matchMetadataPlayers
      // rows even though it happens to share their field name.
      ["kills", "apps/api/src/corpus/shouldNeverApply.test.ts"],
      ["farmScore", "apps/api/src/corpus/shouldNeverApply.test.ts"],
    ]);

    const merged = specsWithLivePins(specs, livePins);

    expect(merged.find((s) => s.field === "resourceSamples")?.pin).toBe(
      "apps/api/src/corpus/fake.test.ts",
    );
    expect(merged.find((s) => s.source === "vendor-cache")?.pin).toBeNull();
    expect(
      merged.find((s) => s.source === "matchMetadataPlayers")?.pin,
    ).toBeNull();
  });
});

describe("isThresholdGoverned", () => {
  it("is true for vendor-cache and matchMetadataPlayers, false for every stream source", () => {
    expect(isThresholdGoverned("vendor-cache")).toBe(true);
    expect(isThresholdGoverned("matchMetadataPlayers")).toBe(true);
    expect(isThresholdGoverned("resourceSamples")).toBe(false);
    expect(isThresholdGoverned("itemStates")).toBe(false);
    expect(isThresholdGoverned("goldLostSteps")).toBe(false);
  });
});
