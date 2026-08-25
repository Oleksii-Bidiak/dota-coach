import { describe, expect, it } from "vitest";

import {
  compareInventoryDrift,
  driftReportFires,
  DriftInputError,
  type DriftAcknowledgement,
  type DriftReport,
} from "./inventoryDrift";
import {
  ENTITY_DECLARED,
  ENTITY_DECLARED_REASON,
  type CensusDocument,
  type CensusSampling,
  type CombatLogInventory,
  type EntityInventory,
  type MessageInventory,
} from "./inventoryMerge";

// --- fixture builders -------------------------------------------------------
// Every builder returns a MINIMAL valid document; each test overrides only
// the fields it cares about, so a reader sees the delta a test is about
// rather than re-deriving the whole shape each time.

const SAMPLING: CensusSampling = {
  censusSampleEvery: 500,
  mode: "adaptive",
  keyUnion: { sampled: null, adaptive: null, exhaustive: null },
  scope: "all classes",
  elapsedSeconds: 1,
  replay: "probe.dem",
};

function combatLogInventory(
  overrides: Partial<CombatLogInventory> = {},
): CombatLogInventory {
  return {
    $comment: [],
    generatedOn: "2026-08-25",
    types: {},
    fields: {},
    observed: { replays: [] },
    acknowledgements: [],
    ...overrides,
  };
}

function entityInventory(
  overrides: Partial<EntityInventory> = {},
): EntityInventory {
  return {
    $comment: [],
    generatedOn: "2026-08-25",
    declared: ENTITY_DECLARED,
    declaredReason: ENTITY_DECLARED_REASON,
    sampling: SAMPLING,
    classes: {},
    observed: { replays: [] },
    acknowledgements: [],
    ...overrides,
  };
}

function messageInventory(
  overrides: Partial<MessageInventory> = {},
): MessageInventory {
  return {
    $comment: [],
    generatedOn: "2026-08-25",
    manta: "v1.5.0",
    messages: {},
    gameEvents: { declared: { note: "", events: {} }, observed: {}, read: [] },
    observed: { replays: [] },
    acknowledgements: [],
    ...overrides,
  };
}

function census(overrides: Partial<CensusDocument> = {}): CensusDocument {
  return {
    source: { replay: "probe.dem", container: "raw", gameBuild: 6869 },
    declared: { manta: "v1.5.0", types: [], fields: [] },
    combatLog: {},
    ...overrides,
  };
}

const THRESHOLDS = {
  fillRateDeltaPp: 5,
  valueSetNoveltyFraction: 0.15,
  rangeSpanMultiple: 3,
};

/** Narrows a DriftReport to its `combatLog` variant, failing loudly if it is not one. */
function asCombatLogReport(
  report: DriftReport,
): Extract<DriftReport, { layer: "combatLog" }> {
  if (report.layer !== "combatLog") {
    throw new Error(`expected a combatLog report, got layer=${report.layer}`);
  }
  return report;
}

describe("compareInventoryDrift — combat log", () => {
  it("reports zero drift on a clean comparison — the same type on both sides", () => {
    const previous = combatLogInventory({
      types: {
        DOTA_COMBATLOG_DAMAGE: {
          declared: true,
          observed: {
            byBuild: [
              {
                build: 6869,
                replays: 1,
                entries: 100,
                firstSeen: "2026-08-01",
                lastSeen: "2026-08-01",
              },
            ],
          },
          read: true,
        },
      },
    });
    const incoming = census({
      combatLog: { DOTA_COMBATLOG_DAMAGE: { entries: 50, fields: {} } },
    });
    const report = compareInventoryDrift({
      layer: "combatLog",
      previous,
      census: incoming,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    expect(driftReportFires(report)).toBe(false);
    const combatLogReport = asCombatLogReport(report);
    expect(combatLogReport.names.types.appeared).toEqual([]);
    expect(combatLogReport.names.types.disappeared).toEqual([]);
  });

  it("reports an appeared type and does NOT count a never-observed declared type as disappeared", () => {
    const previous = combatLogInventory({
      types: {
        DOTA_COMBATLOG_DAMAGE: {
          declared: true,
          observed: {
            byBuild: [
              {
                build: 6869,
                replays: 1,
                entries: 100,
                firstSeen: "2026-08-01",
                lastSeen: "2026-08-01",
              },
            ],
          },
          read: true,
        },
        DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED: {
          declared: true,
          observed: null, // never observed on any replay merged so far
          read: false,
        },
      },
    });
    const incoming = census({
      combatLog: {
        DOTA_COMBATLOG_DAMAGE: { entries: 50, fields: {} },
        DOTA_COMBATLOG_GOLD: { entries: 10, fields: {} }, // brand new
      },
    });
    const report = compareInventoryDrift({
      layer: "combatLog",
      previous,
      census: incoming,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    const combatLogReport = asCombatLogReport(report);
    expect(combatLogReport.names.types.appeared).toEqual([
      "DOTA_COMBATLOG_GOLD",
    ]);
    expect(combatLogReport.names.types.disappeared).toEqual([]);
    expect(combatLogReport.names.types.neverObserved).toEqual([
      "DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED",
    ]);
  });

  it("reports an empty census against a populated artifact as a parse problem, not as every name disappearing", () => {
    const previous = combatLogInventory({
      types: {
        DOTA_COMBATLOG_DAMAGE: {
          declared: true,
          observed: {
            byBuild: [
              {
                build: 6869,
                replays: 1,
                entries: 100,
                firstSeen: "2026-08-01",
                lastSeen: "2026-08-01",
              },
            ],
          },
          read: true,
        },
      },
    });
    const incoming = census({ combatLog: {} });
    expect(() =>
      compareInventoryDrift({
        layer: "combatLog",
        previous,
        census: incoming,
        build: 6869,
        thresholds: THRESHOLDS,
        acknowledgements: [],
      }),
    ).toThrow(DriftInputError);
  });
});

describe("compareInventoryDrift — messages (layer 3, names only)", () => {
  it("reports zero drift on a clean comparison — the same observed callback on both sides", () => {
    const previous = messageInventory({
      messages: {
        OnCDOTAMatchMetadataFile: {
          message: "CDOTAMatchMetadataFile",
          enum: "EDotaUserMessages_DOTA_UM_MatchMetadata",
          family: "EDotaUserMessages",
          domain: true,
          read: false,
          declared: {},
          observed: {
            byBuild: [
              {
                build: 6869,
                replays: 1,
                occurrences: 1,
                firstSeen: "2026-08-25",
                lastSeen: "2026-08-25",
              },
            ],
          },
          fields: {},
        },
      },
    });
    const incoming = census({
      messages: {
        manta: "v1.5.0",
        callbacks: {
          OnCDOTAMatchMetadataFile: {
            message: "CDOTAMatchMetadataFile",
            enum: "EDotaUserMessages_DOTA_UM_MatchMetadata",
            family: "EDotaUserMessages",
            domain: true,
            read: false,
            declared: {},
            occurrences: 1,
            fields: {},
          },
        },
        gameEvents: {
          declared: { note: "", events: {} },
          observed: {},
          read: [],
        },
      },
    });
    const report = compareInventoryDrift({
      layer: "messages",
      previous,
      census: incoming,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    expect(driftReportFires(report)).toBe(false);
  });
});

describe("compareInventoryDrift — entities (D-08 signature)", () => {
  function entityCensus(propertyOverride: Record<string, unknown>) {
    return census({
      entities: {
        CDOTA_PlayerResource: {
          entities: 1,
          updates: 1000,
          keys: {},
          properties: propertyOverride as never,
        },
      },
      sampling: SAMPLING,
    });
  }

  function previousWithProperty(signatureOverride: Record<string, unknown>) {
    return entityInventory({
      classes: {
        CDOTA_PlayerResource: {
          declared: ENTITY_DECLARED,
          observed: {
            byBuild: [
              {
                build: 6869,
                replays: 1,
                entities: 1,
                updates: 1000,
                samples: 1000,
                firstSeen: "2026-08-01",
                lastSeen: "2026-08-01",
              },
            ],
          },
          signatureScope: "full",
          propertyNames: ["m_foo"],
          properties: {
            m_foo: {
              declared: ENTITY_DECLARED,
              observed: {
                byBuild: [
                  { build: 6869, replays: 1, ...signatureOverride },
                ] as never,
              },
              read: false,
            },
          },
        },
      },
    });
  }

  it("computes a fill-rate move correctly from two pairs with DIFFERENT denominators", () => {
    const previous = previousWithProperty({
      presentOn: 10,
      ofSamples: 100, // 10%
      signatureMode: "adaptive",
      sample: "1",
      firstSeen: "2026-08-01",
      lastSeen: "2026-08-01",
    });
    const incoming = entityCensus({
      m_foo: {
        presentOn: 900,
        ofSamples: 1000, // 90% — a very different denominator AND numerator
        signatureMode: "adaptive",
        sample: "1",
      },
    });
    const report = compareInventoryDrift({
      layer: "entities",
      previous,
      census: incoming,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    expect(report.signatureRows).toHaveLength(1);
    const row = report.signatureRows[0]!;
    expect(row.fillRate?.previous).toEqual({ presentOn: 10, ofSamples: 100 });
    expect(row.fillRate?.incoming).toEqual({ presentOn: 900, ofSamples: 1000 });
    expect(row.fillRate?.exceedsThreshold).toBe(true); // 80pp move >= 5pp threshold
  });

  it("refuses the value-set delta with a reason when either side has OVERFLOWED", () => {
    const previous = previousWithProperty({
      presentOn: 100,
      ofSamples: 100,
      signatureMode: "adaptive",
      sample: "a",
      valueSet: ["a=50", "b=50"],
      firstSeen: "2026-08-01",
      lastSeen: "2026-08-01",
    });
    const incoming = entityCensus({
      m_foo: {
        presentOn: 100,
        ofSamples: 100,
        signatureMode: "adaptive",
        sample: "a",
        distinctAtLeast: 40, // overflowed censusValueSetCap on THIS side
      },
    });
    const report = compareInventoryDrift({
      layer: "entities",
      previous,
      census: incoming,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    const row = report.signatureRows[0]!;
    expect(row.valueSet?.refused).toBe(true);
    expect(row.valueSet?.refusedReason).toBeTruthy();
    expect(row.valueSet?.exceedsThreshold).toBe(false);
  });

  it("refuses the range delta when one side already refused its OWN range", () => {
    const previous = previousWithProperty({
      presentOn: 100,
      ofSamples: 100,
      signatureMode: "adaptive",
      sample: "x",
      rangeUnavailable: "values are not all numeric",
      firstSeen: "2026-08-01",
      lastSeen: "2026-08-01",
    });
    const incoming = entityCensus({
      m_foo: {
        presentOn: 100,
        ofSamples: 100,
        signatureMode: "adaptive",
        sample: "5",
        min: 0,
        max: 10,
      },
    });
    const report = compareInventoryDrift({
      layer: "entities",
      previous,
      census: incoming,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    const row = report.signatureRows[0]!;
    expect(row.range?.refused).toBe(true);
    expect(row.range?.refusedReason).toBe("values are not all numeric");
  });

  it("skips a signatureMode MISMATCH and counts it, rather than comparing across it", () => {
    const previous = previousWithProperty({
      presentOn: 25,
      ofSamples: 50,
      signatureMode: "adaptive",
      sample: "1",
      firstSeen: "2026-08-01",
      lastSeen: "2026-08-01",
    });
    const incoming = entityCensus({
      m_foo: {
        presentOn: 25000,
        ofSamples: 25000,
        signatureMode: "exhaustive", // a DIFFERENT mode — the two rates are not comparable
        sample: "1",
      },
    });
    const report = compareInventoryDrift({
      layer: "entities",
      previous,
      census: incoming,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    expect(report.signatureRows).toHaveLength(0);
    expect(report.modeMismatches).toHaveLength(1);
    expect(report.modeMismatches[0]).toMatchObject({
      className: "CDOTA_PlayerResource",
      property: "m_foo",
      previousMode: "adaptive",
      incomingMode: "exhaustive",
    });
  });
});

describe("compareInventoryDrift — acknowledgements (D-09)", () => {
  const previous = combatLogInventory({
    types: {
      DOTA_COMBATLOG_DAMAGE: {
        declared: true,
        observed: {
          byBuild: [
            {
              build: 6869,
              replays: 1,
              entries: 100,
              firstSeen: "2026-08-01",
              lastSeen: "2026-08-01",
            },
          ],
        },
        read: true,
      },
    },
  });
  const incomingWithNewType = census({
    combatLog: {
      DOTA_COMBATLOG_DAMAGE: { entries: 50, fields: {} },
      DOTA_COMBATLOG_GOLD: { entries: 10, fields: {} },
    },
  });

  it("a MATCHING acknowledgement clears its row and the report no longer fires", () => {
    const ack: DriftAcknowledgement = {
      build: 6869,
      layer: "combatLog",
      appeared: ["DOTA_COMBATLOG_GOLD"],
      disappeared: [],
      signatureRows: [],
      date: "2026-08-25",
      reason: "manta build 6869 started emitting GOLD, expected",
    };
    const report = compareInventoryDrift({
      layer: "combatLog",
      previous,
      census: incomingWithNewType,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [ack],
    });
    expect(driftReportFires(report)).toBe(false);
    expect(report.acknowledged.remainingAppeared).toEqual([]);
  });

  it("a STALE acknowledgement fails even when the underlying diff it names is gone", () => {
    const cleanIncoming = census({
      combatLog: { DOTA_COMBATLOG_DAMAGE: { entries: 50, fields: {} } },
    });
    const staleAck: DriftAcknowledgement = {
      build: 6869,
      layer: "combatLog",
      appeared: ["DOTA_COMBATLOG_GOLD"], // GOLD never appeared in THIS run
      disappeared: [],
      signatureRows: [],
      date: "2026-08-25",
      reason: "recorded against a difference that is no longer present",
    };
    const report = compareInventoryDrift({
      layer: "combatLog",
      previous,
      census: cleanIncoming,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [staleAck],
    });
    expect(report.acknowledged.stale).toHaveLength(1);
    expect(driftReportFires(report)).toBe(true);
  });

  it("an acknowledgement with an empty REASON fails — a record with no reason records nothing", () => {
    const reasonlessAck: DriftAcknowledgement = {
      build: 6869,
      layer: "combatLog",
      appeared: ["DOTA_COMBATLOG_GOLD"],
      disappeared: [],
      signatureRows: [],
      date: "2026-08-25",
      reason: "   ",
    };
    const report = compareInventoryDrift({
      layer: "combatLog",
      previous,
      census: incomingWithNewType,
      build: 6869,
      thresholds: THRESHOLDS,
      acknowledgements: [reasonlessAck],
    });
    expect(report.acknowledged.reasonless).toHaveLength(1);
    expect(report.acknowledged.remainingAppeared).toEqual([
      "DOTA_COMBATLOG_GOLD",
    ]);
    expect(driftReportFires(report)).toBe(true);
  });
});
