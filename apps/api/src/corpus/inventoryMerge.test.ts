import { describe, expect, it } from "vitest";

import {
  CensusValidationError,
  ENTITY_DECLARED,
  ENTITY_VALUES_FILE,
  INVENTORY_LAYERS,
  SignatureModeMismatchError,
  UnkeyableObservationError,
  currentFullSignatureClasses,
  entityClassSignatureScope,
  mergeCombatLogObservation,
  mergeEntityObservation,
  projectEntityNames,
  renderCombatLogInventory,
  renderEntityInventory,
  renderInventoryIndex,
  type CensusClass,
  type CensusDocument,
  type InventoryAcknowledgement,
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

/** Entity-layer fixture, mirroring `census()` above but with `entities`/`sampling` populated (Task 4, 01.3-11). */
function entityCensus(overrides: Partial<CensusDocument> = {}): CensusDocument {
  return {
    ...census(),
    entities: {
      CDOTA_Unit_Hero_Pudge: {
        entities: 1,
        updates: 500,
        keys: { m_iHealth: "600 (int32)" },
        properties: {
          m_iHealth: {
            presentOn: 3,
            ofSamples: 5,
            sample: "600",
            signatureMode: "adaptive",
            valueSet: ["100=1", "600=2"],
            min: 100,
            max: 600,
          },
        },
      },
      CBodyComponentDCG: {
        entities: 1,
        updates: 500,
        keys: { m_cellX: "64 (uint32)" },
        properties: {
          m_cellX: {
            presentOn: 5,
            ofSamples: 5,
            sample: "64",
            signatureMode: "adaptive",
            valueSet: ["64=5"],
            min: 64,
            max: 64,
          },
        },
      },
    },
    sampling: {
      censusSampleEvery: 500,
      mode: "adaptive",
      keyUnion: { sampled: null, adaptive: 2, exhaustive: null },
      scope: "all classes",
      elapsedSeconds: 1.2,
      replay: "8916184747.dem.bz2",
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
      // `entities`/`sampling` are now real typed fields on CensusDocument
      // (Task 1/2, 01.3-11) — using a genuinely UNKNOWN key here keeps this
      // test's original intent (an extra key this merge does not read).
      futureField: { CDOTA_PlayerResource: {} },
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

  it("carries D-09's acknowledgements through unchanged (Task 2, 01.3-13) — no default renders an empty ledger, not a missing key", () => {
    const { merged } = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    const withoutAcks = renderCombatLogInventory({
      accumulated: merged,
      declared: { types: [], fields: [] },
      read: { types: [], fields: [] },
      generatedOn: "2026-08-24",
    });
    expect(withoutAcks.acknowledgements).toEqual([]);

    const ack: InventoryAcknowledgement = {
      build: 6869,
      layer: "combatLog",
      appeared: ["DOTA_COMBATLOG_GOLD"],
      disappeared: [],
      signatureRows: [],
      date: "2026-08-24",
      reason: "manta build 6869 started emitting GOLD",
    };
    const withAcks = renderCombatLogInventory({
      accumulated: merged,
      declared: { types: [], fields: [] },
      read: { types: [], fields: [] },
      generatedOn: "2026-08-24",
      acknowledgements: [ack],
    });
    expect(withAcks.acknowledgements).toEqual([ack]);
  });

  it("sorts the acknowledgements ledger deterministically by build/layer/date/reason (rule 5)", () => {
    const { merged } = mergeCombatLogObservation({
      previous: undefined,
      census: census(),
      observedOn: "2026-08-24",
    });
    const later: InventoryAcknowledgement = {
      build: 6900,
      layer: "combatLog",
      appeared: [],
      disappeared: ["DOTA_COMBATLOG_HEAL"],
      signatureRows: [],
      date: "2026-09-01",
      reason: "b",
    };
    const earlier: InventoryAcknowledgement = {
      build: 6869,
      layer: "combatLog",
      appeared: ["DOTA_COMBATLOG_GOLD"],
      disappeared: [],
      signatureRows: [],
      date: "2026-08-24",
      reason: "a",
    };
    const rendered = renderCombatLogInventory({
      accumulated: merged,
      declared: { types: [], fields: [] },
      read: { types: [], fields: [] },
      generatedOn: "2026-08-24",
      acknowledgements: [later, earlier],
    });
    expect(rendered.acknowledgements).toEqual([earlier, later]);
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

  it("emits entities' own headline shape (classes/pairs/keyUnion) rather than layer 1's types/fields shape", () => {
    const index = renderInventoryIndex(
      {
        entities: {
          declared: ENTITY_DECLARED,
          classes: 120,
          fullSignatureClasses: 12,
          distinctPropertyNames: 250,
          pairs: 1400,
          readPairs: 40,
          keyUnion: { sampled: 300, adaptive: 900, exhaustive: 1200 },
        },
      },
      "2026-08-24",
    );
    const entitiesRow = index.layers.find((row) => row.layer === "entities");
    expect(entitiesRow).toMatchObject({
      layer: "entities",
      classes: 120,
      pairs: 1400,
      keyUnion: { sampled: 300, adaptive: 900, exhaustive: 1200 },
    });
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

describe("mergeEntityObservation", () => {
  it("refuses a census whose gameBuild is 0", () => {
    const zero = entityCensus({
      source: { replay: "x.dem", container: "raw", gameBuild: 0 },
    });
    expect(() =>
      mergeEntityObservation({
        previous: undefined,
        census: zero,
        observedOn: "2026-08-24",
      }),
    ).toThrow(UnkeyableObservationError);
  });

  it("refuses a census missing entities/sampling — older than Task 1/2", () => {
    const preTask1 = census();
    expect(() =>
      mergeEntityObservation({
        previous: undefined,
        census: preTask1,
        observedOn: "2026-08-24",
      }),
    ).toThrow(CensusValidationError);
  });

  it("merges a census into an empty artifact, keyed by class then property", () => {
    const { merged, alreadyMerged } = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    expect(alreadyMerged).toBe(false);
    expect(
      merged.classes.CDOTA_Unit_Hero_Pudge?.properties.m_iHealth?.byBuild,
    ).toEqual([
      {
        build: 6869,
        replays: 1,
        presentOn: 3,
        ofSamples: 5,
        signatureMode: "adaptive",
        sample: "600",
        valueSet: ["100=1", "600=2"],
        min: 100,
        max: 600,
        firstSeen: "2026-08-24",
        lastSeen: "2026-08-24",
      },
    ]);
  });

  it("is idempotent by replay identity — a re-merge of the same replay is a no-op", () => {
    const first = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    const second = mergeEntityObservation({
      previous: first.merged,
      census: entityCensus(),
      observedOn: "2026-09-01",
    });
    expect(second.alreadyMerged).toBe(true);
    expect(second.merged).toEqual(first.merged);
  });

  it("sums presentOn/ofSamples across replays of the SAME build, additive and never-erasing", () => {
    const first = mergeEntityObservation({
      previous: undefined,
      census: entityCensus({
        source: {
          replay: "a.dem.bz2",
          container: "bzip2",
          gameBuild: 6869,
        },
      }),
      observedOn: "2026-08-24",
    });
    const second = mergeEntityObservation({
      previous: first.merged,
      census: entityCensus({
        source: {
          replay: "b.dem.bz2",
          container: "bzip2",
          gameBuild: 6869,
        },
      }),
      observedOn: "2026-09-01",
    });
    const row =
      second.merged.classes.CDOTA_Unit_Hero_Pudge?.properties.m_iHealth
        ?.byBuild[0];
    expect(row?.replays).toBe(2);
    expect(row?.presentOn).toBe(6);
    expect(row?.ofSamples).toBe(10);
    // Value sets union additively: both replays saw "600" twice each and
    // "100" once each.
    expect(row?.valueSet).toEqual(["100=2", "600=4"]);
    expect(row?.firstSeen).toBe("2026-08-24");
    expect(row?.lastSeen).toBe("2026-09-01");
  });

  it("marks a merged value set overflowed once the UNION of both sides crosses the cap, even when neither side alone did", () => {
    const many = (count: number, offset: number): string[] =>
      Array.from({ length: count }, (_, i) => `v${i + offset}=1`);
    const a = entityCensus({
      source: { replay: "a.dem.bz2", container: "bzip2", gameBuild: 6869 },
      entities: {
        CDOTA_Unit_Hero_Pudge: {
          entities: 1,
          updates: 500,
          keys: {},
          properties: {
            m_wideProp: {
              presentOn: 20,
              ofSamples: 20,
              sample: "v0",
              signatureMode: "adaptive",
              valueSet: many(20, 0),
            },
          },
        },
      },
    });
    const b = entityCensus({
      source: { replay: "b.dem.bz2", container: "bzip2", gameBuild: 6869 },
      entities: {
        CDOTA_Unit_Hero_Pudge: {
          entities: 1,
          updates: 500,
          keys: {},
          properties: {
            m_wideProp: {
              presentOn: 20,
              ofSamples: 20,
              sample: "v20",
              signatureMode: "adaptive",
              valueSet: many(20, 20),
            },
          },
        },
      },
    });
    const first = mergeEntityObservation({
      previous: undefined,
      census: a,
      observedOn: "2026-08-24",
    });
    const second = mergeEntityObservation({
      previous: first.merged,
      census: b,
      observedOn: "2026-09-01",
    });
    const row =
      second.merged.classes.CDOTA_Unit_Hero_Pudge?.properties.m_wideProp
        ?.byBuild[0];
    expect(row?.valueSet).toBeUndefined();
    expect(row?.distinctAtLeast).toBe(40);
  });

  it("voids the merged range once EITHER side saw a non-numeric value, rather than dropping it", () => {
    const numeric = entityCensus({
      source: { replay: "a.dem.bz2", container: "bzip2", gameBuild: 6869 },
      entities: {
        CDOTA_Unit_Hero_Pudge: {
          entities: 1,
          updates: 500,
          keys: {},
          properties: {
            m_flSpeed: {
              presentOn: 5,
              ofSamples: 5,
              sample: "300",
              signatureMode: "adaptive",
              valueSet: ["300=5"],
              min: 300,
              max: 300,
            },
          },
        },
      },
    });
    const nonNumeric = entityCensus({
      source: { replay: "b.dem.bz2", container: "bzip2", gameBuild: 6869 },
      entities: {
        CDOTA_Unit_Hero_Pudge: {
          entities: 1,
          updates: 500,
          keys: {},
          properties: {
            m_flSpeed: {
              presentOn: 5,
              ofSamples: 5,
              sample: "true",
              signatureMode: "adaptive",
              valueSet: ["true=5"],
              rangeUnavailable: "values are not all numeric",
            },
          },
        },
      },
    });
    const first = mergeEntityObservation({
      previous: undefined,
      census: numeric,
      observedOn: "2026-08-24",
    });
    const second = mergeEntityObservation({
      previous: first.merged,
      census: nonNumeric,
      observedOn: "2026-09-01",
    });
    const row =
      second.merged.classes.CDOTA_Unit_Hero_Pudge?.properties.m_flSpeed
        ?.byBuild[0];
    expect(row?.min).toBeUndefined();
    expect(row?.max).toBeUndefined();
    expect(row?.rangeUnavailable).toBe("values are not all numeric");
  });

  it("refuses to merge two replays whose signatureMode disagrees for the same property", () => {
    const adaptive = entityCensus();
    const exhaustive: CensusDocument = {
      ...entityCensus({
        source: { replay: "b.dem.bz2", container: "bzip2", gameBuild: 6869 },
      }),
      entities: {
        CDOTA_Unit_Hero_Pudge: {
          entities: 1,
          updates: 500,
          keys: {},
          properties: {
            m_iHealth: {
              presentOn: 3,
              ofSamples: 5,
              sample: "600",
              signatureMode: "exhaustive",
            },
          },
        },
      },
    };
    const first = mergeEntityObservation({
      previous: undefined,
      census: adaptive,
      observedOn: "2026-08-24",
    });
    expect(() =>
      mergeEntityObservation({
        previous: first.merged,
        census: exhaustive,
        observedOn: "2026-09-01",
      }),
    ).toThrow(SignatureModeMismatchError);
  });
});

describe("entityClassSignatureScope", () => {
  it("is 'full' for a hero class, PlayerResource and GamerulesProxy — the same three censusMatches already defaults to", () => {
    expect(entityClassSignatureScope("CDOTA_Unit_Hero_Pudge")).toBe("full");
    expect(entityClassSignatureScope("CDOTA_PlayerResource")).toBe("full");
    expect(entityClassSignatureScope("CDOTAGamerulesProxy")).toBe("full");
  });

  it("is 'namesOnly' for engine plumbing and for the per-ability/per-item classes a blanket CDOTA-prefix rule would have wrongly marked full", () => {
    expect(entityClassSignatureScope("CBodyComponentDCG")).toBe("namesOnly");
    // Measured 2026-08-25 on the probe replay: a literal "starts with
    // CDOTA" rule marks 409 of 426 classes full (170 CDOTA_Ability_*, 178
    // CDOTA_Item_*) and renders to 31.5 MB from ONE replay alone — over 5x
    // the 6 MB bound. These two are that population's own named examples.
    expect(entityClassSignatureScope("CDOTA_Ability_StoneGaze")).toBe(
      "namesOnly",
    );
    expect(entityClassSignatureScope("CDOTA_Item_BlinkDagger")).toBe(
      "namesOnly",
    );
  });

  it("is 'namesOnly' for a hero class OUTSIDE the closed twelve — a prefix rule would wrongly mark this 'full' too", () => {
    // Measured 2026-08-25 (the SECOND size-gate finding): a hero-PREFIX
    // rule (any CDOTA_Unit_Hero_*) still grows unboundedly across a
    // multi-replay corpus — replay 3 of 16 pushed a write attempt to
    // 7,941,777 bytes and the size gate correctly halted it. The fix is a
    // CLOSED set of exactly the ten hero classes the exhaustive reference
    // measurement covers, not a prefix. AntiMage is a real hero class and
    // is deliberately NOT one of the ten.
    expect(entityClassSignatureScope("CDOTA_Unit_Hero_AntiMage")).toBe(
      "namesOnly",
    );
  });

  it("is 'full' for a class named in the widening's own `extra` set (01.7-04, D-23), and stays 'namesOnly' when omitted", () => {
    const extra = new Set(["CDOTA_Unit_Courier"]);
    expect(entityClassSignatureScope("CDOTA_Unit_Courier", extra)).toBe("full");
    expect(entityClassSignatureScope("CDOTA_Unit_Courier")).toBe("namesOnly");
    // A class outside the extra set stays namesOnly even when one is given.
    expect(entityClassSignatureScope("CDOTA_Unit_Roshan", extra)).toBe(
      "namesOnly",
    );
  });
});

describe("currentFullSignatureClasses", () => {
  it("returns [] for an undefined artifact (no artifact yet)", () => {
    expect(currentFullSignatureClasses(undefined)).toEqual([]);
  });

  it("names every class the LAST render marked full, regardless of why", () => {
    const { merged } = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    const rendered = renderEntityInventory({
      accumulated: merged,
      readPatterns: [],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
      extraFullSignatureClasses: ["CBodyComponentDCG"],
    });
    // CDOTA_Unit_Hero_Pudge is in the closed twelve; CBodyComponentDCG was
    // widened via `extra` — both come back from a re-read of the render.
    expect(currentFullSignatureClasses(rendered).sort()).toEqual([
      "CBodyComponentDCG",
      "CDOTA_Unit_Hero_Pudge",
    ]);
  });
});

describe("renderEntityInventory — the entity census widening's ratchet (01.7-04, D-23)", () => {
  it("keeps a per-property row for a class named in extraFullSignatureClasses, exactly like the closed twelve", () => {
    const { merged } = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    const rendered = renderEntityInventory({
      accumulated: merged,
      readPatterns: [],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
      extraFullSignatureClasses: ["CBodyComponentDCG"],
    });
    expect(rendered.classes.CBodyComponentDCG?.signatureScope).toBe("full");
    expect(
      rendered.classes.CBodyComponentDCG?.properties.m_cellX,
    ).toBeDefined();
  });

  it("defaults to [] — every call site written before this parameter existed renders byte-identically", () => {
    const { merged } = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    const withoutExtra = renderEntityInventory({
      accumulated: merged,
      readPatterns: [],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
    });
    const withEmptyExtra = renderEntityInventory({
      accumulated: merged,
      readPatterns: [],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
      extraFullSignatureClasses: [],
    });
    expect(withoutExtra).toEqual(withEmptyExtra);
    expect(withoutExtra.classes.CBodyComponentDCG?.signatureScope).toBe(
      "namesOnly",
    );
  });
});

describe("renderEntityInventory", () => {
  it("carries the exact D-03 declared string on every class and every property row", () => {
    const { merged } = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    const rendered = renderEntityInventory({
      accumulated: merged,
      readPatterns: ["m_iHealth"],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
    });
    expect(rendered.declared).toBe(ENTITY_DECLARED);
    for (const cls of Object.values(rendered.classes)) {
      expect(cls.declared).toBe(ENTITY_DECLARED);
      for (const prop of Object.values(cls.properties)) {
        expect(prop.declared).toBe(ENTITY_DECLARED);
      }
    }
  });

  it("credits read only for property names the patterns match, and never by substring — checked on a full-scope class, the only scope that carries per-property rows", () => {
    const { merged } = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    const rendered = renderEntityInventory({
      accumulated: merged,
      readPatterns: ["m_iHealth"],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
    });
    expect(
      rendered.classes.CDOTA_Unit_Hero_Pudge?.properties.m_iHealth?.read,
    ).toBe(true);
    // `CBodyComponentDCG` is `namesOnly` (doesn't match the narrowed
    // full-scope set) — it carries the name but no per-property `read` row
    // at all, per the size-gate deviation above.
    expect(rendered.classes.CBodyComponentDCG?.properties).toEqual({});
    expect(rendered.classes.CBodyComponentDCG?.propertyNames).toEqual([
      "m_cellX",
    ]);
  });

  it("keeps per-property rows only for full-scope classes; namesOnly classes carry propertyNames but no per-property rows (Task 4's measured size-gate deviation)", () => {
    const { merged } = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    const rendered = renderEntityInventory({
      accumulated: merged,
      readPatterns: [],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
    });
    const heroRow =
      rendered.classes.CDOTA_Unit_Hero_Pudge?.properties.m_iHealth?.observed
        ?.byBuild[0];
    expect(heroRow?.valueSet).toEqual(["100=1", "600=2"]);
    expect(heroRow?.min).toBe(100);
    expect(rendered.classes.CDOTA_Unit_Hero_Pudge?.signatureScope).toBe("full");

    // A `namesOnly` class (CBodyComponentDCG, doesn't match the narrowed
    // full-scope set) carries no PER-PROPERTY row at all — a per-row
    // `declared` string repeated across the ~42,500 pairs one replay's
    // worth of the real corpus produces was measured at 25.8 MB pretty /
    // 13 MB minified, over 4x the 6 MB bound from the MANDATORY row cost
    // alone. `propertyNames` still names and counts every property (D-04:
    // "nothing dropped") at a fraction of the byte cost.
    expect(rendered.classes.CBodyComponentDCG?.properties).toEqual({});
    expect(rendered.classes.CBodyComponentDCG?.propertyNames).toEqual([
      "m_cellX",
    ]);
    expect(rendered.classes.CBodyComponentDCG?.signatureScope).toBe(
      "namesOnly",
    );
    // The class's OWN aggregate counts (entities/updates/samples) still
    // survive regardless of scope.
    expect(rendered.classes.CBodyComponentDCG?.observed?.byBuild[0]).toEqual({
      build: 6869,
      replays: 1,
      entities: 1,
      updates: 500,
      samples: 5,
      firstSeen: "2026-08-24",
      lastSeen: "2026-08-24",
    });
  });

  it("observed is null for a class/property never merged (never fabricated as an empty row)", () => {
    const emptyColumn = { replays: [], classes: {} };
    const rendered = renderEntityInventory({
      accumulated: emptyColumn,
      readPatterns: [],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
    });
    expect(Object.keys(rendered.classes)).toHaveLength(0);
  });

  it("carries D-09's acknowledgements through unchanged (Task 2, 01.3-13)", () => {
    const emptyColumn = { replays: [], classes: {} };
    const sampling = entityCensus().sampling as NonNullable<
      CensusDocument["sampling"]
    >;
    const withoutAcks = renderEntityInventory({
      accumulated: emptyColumn,
      readPatterns: [],
      sampling,
      generatedOn: "2026-08-24",
    });
    expect(withoutAcks.acknowledgements).toEqual([]);

    const ack: InventoryAcknowledgement = {
      build: 6869,
      layer: "entities",
      appeared: [],
      disappeared: [],
      signatureRows: ["CDOTA_PlayerResource.m_foo"],
      date: "2026-08-24",
      reason: "measured signature move, expected",
    };
    const withAcks = renderEntityInventory({
      accumulated: emptyColumn,
      readPatterns: [],
      sampling,
      generatedOn: "2026-08-24",
      acknowledgements: [ack],
    });
    expect(withAcks.acknowledgements).toEqual([ack]);
  });
});

/** Compile-time check that CensusClass's shape matches what the fixtures above build by hand. */
const _typeCheck: CensusClass = {
  entities: 1,
  updates: 1,
  keys: {},
  properties: {},
};
void _typeCheck;

describe("projectEntityNames — the committed half of the entity layer (ADR-0030)", () => {
  function renderedFixture() {
    const { merged } = mergeEntityObservation({
      previous: undefined,
      census: entityCensus(),
      observedOn: "2026-08-24",
    });
    return renderEntityInventory({
      accumulated: merged,
      readPatterns: ["m_iHealth"],
      sampling: entityCensus().sampling as NonNullable<
        CensusDocument["sampling"]
      >,
      generatedOn: "2026-08-24",
    });
  }

  it("keeps every class, every propertyName, signatureScope and the class-level build ledger, and empties every per-property row", () => {
    const rendered = renderedFixture();
    const projected = projectEntityNames(rendered);
    expect(Object.keys(projected.classes)).toEqual(
      Object.keys(rendered.classes),
    );
    for (const [className, cls] of Object.entries(rendered.classes)) {
      const out = projected.classes[className];
      expect(out?.propertyNames).toEqual(cls.propertyNames);
      expect(out?.signatureScope).toBe(cls.signatureScope);
      expect(out?.observed).toEqual(cls.observed);
      expect(out?.properties).toEqual({});
    }
    // The full-scope class DID carry per-property rows before projection —
    // otherwise this test would pass on an inventory with nothing to strip.
    expect(
      Object.keys(rendered.classes.CDOTA_Unit_Hero_Pudge?.properties ?? {})
        .length,
    ).toBeGreaterThan(0);
  });

  it("is a valid seed: the projection round-trips through the accumulator without losing a name", () => {
    const projected = projectEntityNames(renderedFixture());
    // Mirrors `entityAccumulatedFromArtifact` (replayInventory.ts): a class's
    // propertyNames re-seed empty byBuild rows, so nothing named disappears.
    for (const cls of Object.values(projected.classes)) {
      const reseeded = new Set(Object.keys(cls.properties));
      for (const name of cls.propertyNames) reseeded.add(name);
      expect([...reseeded].sort()).toEqual([...cls.propertyNames].sort());
    }
  });

  it("names the values file in its own $comment and does not mutate its input", () => {
    const rendered = renderedFixture();
    const before = JSON.stringify(rendered);
    const projected = projectEntityNames(rendered);
    expect(projected.$comment.join("\n")).toContain(ENTITY_VALUES_FILE);
    expect(JSON.stringify(rendered)).toBe(before);
  });
});
