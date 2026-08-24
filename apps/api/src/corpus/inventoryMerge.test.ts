import { describe, expect, it } from "vitest";

import {
  CensusValidationError,
  INVENTORY_LAYERS,
  UnkeyableObservationError,
  mergeCombatLogObservation,
  renderCombatLogInventory,
  renderInventoryIndex,
  type CensusDocument,
} from "./inventoryMerge";

/**
 * Fixtures built by hand rather than read from a real dump, so these tests
 * stay fast, deterministic, and honest about being unit tests (Task 3,
 * 01.3-10's own instruction).
 */
function census(overrides: Partial<CensusDocument> = {}): CensusDocument {
  return {
    source: {
      replay: "8916184747.dem.bz2",
      container: "bzip2",
      gameBuild: 6869,
    },
    declared: {
      manta: "v1.5.0",
      types: ["DOTA_COMBATLOG_DEATH", "DOTA_COMBATLOG_HEAL"],
      fields: ["value", "health"],
    },
    combatLog: {
      DOTA_COMBATLOG_DEATH: {
        entries: 100,
        fields: {
          value: { setOn: 100, sample: "42" },
          health: { setOn: 90, sample: "0" },
        },
      },
    },
    ...overrides,
  };
}

describe("mergeCombatLogObservation", () => {
  it("refuses a census whose gameBuild is 0, and changes nothing", () => {
    const zero = census({
      source: { replay: "x.dem", container: "raw", gameBuild: 0 },
    });
    expect(() =>
      mergeCombatLogObservation({
        previous: undefined,
        census: zero,
        observedOn: "2026-08-24",
      }),
    ).toThrow(UnkeyableObservationError);
  });

  it("merges a census into an empty artifact, producing observed rows only for what the census carried", () => {
    const { merged, alreadyMerged } = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    expect(alreadyMerged).toBe(false);
    expect(merged.types.DOTA_COMBATLOG_DEATH?.byBuild).toEqual([
      {
        build: 6869,
        replays: 1,
        entries: 100,
        firstSeen: "2026-08-24",
        lastSeen: "2026-08-24",
      },
    ]);
    expect(merged.fields.value?.byBuild).toEqual([
      {
        build: 6869,
        replays: 1,
        setOn: 100,
        firstSeen: "2026-08-24",
        lastSeen: "2026-08-24",
      },
    ]);
    // Rendered, an unobserved declared type reads observed: null, not absent.
    const rendered = renderCombatLogInventory({
      accumulated: merged,
      declared: {
        types: ["DOTA_COMBATLOG_DEATH", "DOTA_COMBATLOG_HEAL"],
        fields: ["value", "health"],
      },
      read: { types: [], fields: [] },
      generatedOn: "2026-08-24",
    });
    expect(rendered.types.DOTA_COMBATLOG_HEAL?.observed).toBeNull();
    expect(rendered.types.DOTA_COMBATLOG_DEATH?.observed).not.toBeNull();
  });

  it("is idempotent by replay identity — merging the same census twice reports alreadyMerged and changes nothing", () => {
    const first = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    const second = mergeCombatLogObservation({
      previous: first.merged,
      census: census(),
      observedOn: "2026-08-25",
    });
    expect(second.alreadyMerged).toBe(true);
    expect(second.merged).toEqual(first.merged);
  });

  it("adds a SECOND replay of the SAME build to the existing row: replays -> 2, entries/setOn add, firstSeen fixed, lastSeen moves", () => {
    const first = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    const second = mergeCombatLogObservation({
      previous: first.merged,
      census: census({
        source: {
          replay: "8916185131.dem.bz2",
          container: "bzip2",
          gameBuild: 6869,
        },
      }),
      observedOn: "2026-08-26",
    });
    expect(second.merged.types.DOTA_COMBATLOG_DEATH?.byBuild).toEqual([
      {
        build: 6869,
        replays: 2,
        entries: 200,
        firstSeen: "2026-08-24",
        lastSeen: "2026-08-26",
      },
    ]);
  });

  it("creates a SECOND byBuild row for a DIFFERENT build and leaves the first untouched", () => {
    const first = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    const second = mergeCombatLogObservation({
      previous: first.merged,
      census: census({
        source: {
          replay: "8916185530.dem.bz2",
          container: "bzip2",
          gameBuild: 7000,
        },
      }),
      observedOn: "2026-08-26",
    });
    const byBuild = second.merged.types.DOTA_COMBATLOG_DEATH?.byBuild ?? [];
    expect(byBuild).toHaveLength(2);
    expect(byBuild[0]).toEqual({
      build: 6869,
      replays: 1,
      entries: 100,
      firstSeen: "2026-08-24",
      lastSeen: "2026-08-24",
    });
    expect(byBuild[1]).toEqual({
      build: 7000,
      replays: 1,
      entries: 100,
      firstSeen: "2026-08-26",
      lastSeen: "2026-08-26",
    });
  });

  it("never erases: a type in the PREVIOUS artifact absent from the INCOMING census keeps every number, including lastSeen", () => {
    const first = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    // A census that observed nothing this second replay's parse saw of
    // DOTA_COMBATLOG_DEATH — an entirely different type instead.
    const second = mergeCombatLogObservation({
      previous: first.merged,
      census: census({
        source: {
          replay: "8916185554.dem.bz2",
          container: "bzip2",
          gameBuild: 6869,
        },
        combatLog: {
          DOTA_COMBATLOG_ITEM: { entries: 5, fields: {} },
        },
      }),
      observedOn: "2026-08-27",
    });
    // DEATH's row is byte-identical to before this merge — D-02's rule.
    expect(second.merged.types.DOTA_COMBATLOG_DEATH?.byBuild).toEqual(
      first.merged.types.DOTA_COMBATLOG_DEATH?.byBuild,
    );
    expect(second.merged.types.DOTA_COMBATLOG_ITEM?.byBuild).toEqual([
      {
        build: 6869,
        replays: 1,
        entries: 5,
        firstSeen: "2026-08-27",
        lastSeen: "2026-08-27",
      },
    ]);
  });

  it("throws a named CensusValidationError when `declared` is missing — a broken input, not a newer parser", () => {
    const broken = census();
    // @ts-expect-error -- deliberately malformed for the test
    delete broken.declared;
    expect(() =>
      mergeCombatLogObservation({
        previous: undefined,
        census: broken,
        observedOn: "2026-08-24",
      }),
    ).toThrow(CensusValidationError);
  });

  it("ignores an unknown extra top-level key rather than throwing — a newer parser, not a broken input", () => {
    const withExtraKey = {
      ...census(),
      $comment: ["a future field"],
      entities: { CDOTA_PlayerResource: {} },
    };
    expect(() =>
      mergeCombatLogObservation({
        previous: undefined,
        census: withExtraKey,
        observedOn: "2026-08-24",
      }),
    ).not.toThrow();
  });
});

describe("renderCombatLogInventory", () => {
  it("recomputes declared and read on every render rather than merging them — a name no longer declared keeps its observations", () => {
    const { merged } = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    const rendered = renderCombatLogInventory({
      accumulated: merged,
      // The pinned manta no longer declares DOTA_COMBATLOG_DEATH in this
      // (hypothetical) render.
      declared: { types: ["DOTA_COMBATLOG_HEAL"], fields: ["health"] },
      read: { types: ["DOTA_COMBATLOG_DEATH"], fields: ["value"] },
      generatedOn: "2026-08-24",
    });
    expect(rendered.types.DOTA_COMBATLOG_DEATH?.declared).toBe(false);
    expect(rendered.types.DOTA_COMBATLOG_DEATH?.read).toBe(true);
    // Every observation this type ever earned survives the declared flip.
    expect(rendered.types.DOTA_COMBATLOG_DEATH?.observed).not.toBeNull();
  });

  it("produces byte-identical output across two renders of the same accumulated state", () => {
    const { merged } = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    const input = {
      accumulated: merged,
      declared: { types: ["DOTA_COMBATLOG_DEATH"], fields: ["value"] },
      read: { types: [], fields: [] },
      generatedOn: "2026-08-24",
    };
    const a = JSON.stringify(renderCombatLogInventory(input));
    const b = JSON.stringify(renderCombatLogInventory(input));
    expect(a).toBe(b);
  });

  it("a merge on a LATER date moves lastSeen but never firstSeen", () => {
    const first = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    const second = mergeCombatLogObservation({
      previous: first.merged,
      census: census({
        source: {
          replay: "another.dem.bz2",
          container: "bzip2",
          gameBuild: 6869,
        },
      }),
      observedOn: "2026-09-01",
    });
    const row = second.merged.types.DOTA_COMBATLOG_DEATH?.byBuild[0];
    expect(row?.firstSeen).toBe("2026-08-24");
    expect(row?.lastSeen).toBe("2026-09-01");
  });
});

describe("renderInventoryIndex", () => {
  it("emits a row for all three layers, with the two not-yet-emitted layers carrying an explicit state string", () => {
    const index = renderInventoryIndex(
      {
        combatLog: {
          declaredTypes: 45,
          observedTypes: 18,
          readTypes: 18,
          declaredFields: 82,
          observedFields: 63,
          readFields: 63,
        },
      },
      "2026-08-24",
    );
    expect(index.layers).toHaveLength(3);
    const byLayer = Object.fromEntries(
      index.layers.map((row) => [row.layer, row]),
    );
    expect(byLayer.combatLog).not.toHaveProperty("state");
    expect(byLayer.entities).toHaveProperty("state");
    expect(byLayer.messages).toHaveProperty("state");
  });

  it("INVENTORY_LAYERS declares all three layers with a file path each", () => {
    expect(INVENTORY_LAYERS.map((l) => l.layer)).toEqual([
      "combatLog",
      "entities",
      "messages",
    ]);
    for (const layer of INVENTORY_LAYERS) {
      expect(layer.file).toContain("docs/generated/");
    }
  });
});
