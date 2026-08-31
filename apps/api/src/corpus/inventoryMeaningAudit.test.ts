import { describe, expect, it } from "vitest";

import {
  auditMeanings,
  parseCoverageLedger,
  type CoveredGroup,
  type DescriptionEntry,
} from "./inventoryMeaningAudit";

const GROUP: CoveredGroup = {
  group: "combatlog:testFamily",
  layer: "combatLog",
  since: "01.7-01",
  names: ["field_a"],
};

const VALID_UNDECIDABLE: DescriptionEntry = {
  provenance: "undecidable",
  family: "testFamily",
  routes: [],
  evidence: {
    refereeAttempted: "probe:example",
    rung: 1,
    number: "50% (5/10)",
    recordedIn: "docs/DATA-VERDICTS.md § Corpses",
  },
};

describe("auditMeanings — forward violations", () => {
  it("a clean input returns zero violations", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: { field_a: VALID_UNDECIDABLE },
      coveredGroups: [GROUP],
    });
    expect(report.forwardViolations).toEqual([]);
    expect(report.ratchetViolations).toEqual([]);
    expect(report.byGroup).toEqual([
      {
        group: GROUP.group,
        layer: GROUP.layer,
        described: 0,
        undecidable: 1,
        covered: 1,
        total: 1,
      },
    ]);
  });

  it("missingMeaning — a covered name with no description entry at all", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: {},
      coveredGroups: [GROUP],
    });
    expect(report.forwardViolations).toHaveLength(1);
    expect(report.forwardViolations[0]?.verdict).toBe("missingMeaning");
  });

  it("missingMeaning — a description entry present but no provenance tag", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: { field_a: {} },
      coveredGroups: [GROUP],
    });
    expect(report.forwardViolations).toHaveLength(1);
    expect(report.forwardViolations[0]?.verdict).toBe("missingMeaning");
  });

  it("missingRouteDecision — a description entry with no routes key", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: {
        field_a: { provenance: "measured", evidence: "x" },
      },
      coveredGroups: [GROUP],
    });
    expect(report.forwardViolations).toHaveLength(1);
    expect(report.forwardViolations[0]?.verdict).toBe("missingRouteDecision");
  });

  it("malformedUndecidable — an undecidable entry missing one evidence field", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: {
        field_a: {
          provenance: "undecidable",
          routes: [],
          evidence: {
            refereeAttempted: "probe:example",
            rung: 1,
            recordedIn: "docs/DATA-VERDICTS.md § Corpses",
            // number omitted on purpose
          },
        },
      },
      coveredGroups: [GROUP],
    });
    expect(report.forwardViolations).toHaveLength(1);
    expect(report.forwardViolations[0]?.verdict).toBe("malformedUndecidable");
    expect(report.forwardViolations[0]?.reason).toContain("number");
  });

  it("tier4WithoutRule — a tier-4 route with a blank rule", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: {
        field_a: {
          provenance: "measured",
          evidence: "x",
          routes: [
            {
              id: "route-1",
              tier: 4,
              rule: "",
              status: "candidate",
            },
          ],
        },
      },
      coveredGroups: [GROUP],
    });
    expect(report.forwardViolations).toHaveLength(1);
    expect(report.forwardViolations[0]?.verdict).toBe("tier4WithoutRule");
    expect(report.forwardViolations[0]?.reason).toContain("route-1");
  });

  it("the ratchet violation — a recorded family absent from every covered group", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a", "field_b"]),
      descriptionFields: {
        field_a: VALID_UNDECIDABLE,
        field_b: {
          provenance: "measured",
          evidence: "x",
          routes: [],
          family: "unlistedFamily",
        },
      },
      coveredGroups: [GROUP],
    });
    expect(report.forwardViolations).toEqual([]);
    expect(report.ratchetViolations).toEqual([
      { family: "unlistedFamily", names: ["field_b"] },
    ]);
  });

  it("a names-as-own-families group (D-02 no-op collapse, e.g. entities:gameRules) never trips the ratchet on its own members", () => {
    const NOOP_GROUP: CoveredGroup = {
      group: "entities:gameRules",
      layer: "entities",
      since: "01.7-09",
      names: ["m_bGamePaused", "m_nGameState"],
    };
    const report = auditMeanings({
      inventoryNames: new Set(["m_bGamePaused", "m_nGameState"]),
      descriptionFields: {
        // Each record's OWN family equals its OWN name — never the shared
        // "gameRules" string a familyKeyOf-only check would expect.
        m_bGamePaused: {
          provenance: "measured",
          evidence: "x",
          routes: [],
          family: "m_bGamePaused",
        },
        m_nGameState: {
          provenance: "measured",
          evidence: "x",
          routes: [],
          family: "m_nGameState",
        },
      },
      coveredGroups: [NOOP_GROUP],
    });
    expect(report.ratchetViolations).toEqual([]);
  });

  it("a REAL collapse group (D-02, e.g. entities:playerResource's per-slot families) never trips the ratchet — 01.7-10 regression", () => {
    const REAL_COLLAPSE_GROUP: CoveredGroup = {
      group: "entities:playerResource",
      layer: "entities",
      since: "01.7-10",
      // The ledger declares the BARE leaf names, matching the artifact's
      // own JSON keys (replayDescribe.ts's terminalM_SegmentOf) — never the
      // collapsed family string itself.
      names: ["m_unFowTeam", "m_vecEventsForDisplay"],
    };
    const report = auditMeanings({
      inventoryNames: new Set(["m_unFowTeam", "m_vecEventsForDisplay"]),
      descriptionFields: {
        // A CONTAINER-index family: the collapsed family carries a shared
        // prefix + placeholder + the bare leaf as its OWN last segment.
        m_unFowTeam: {
          provenance: "measured",
          evidence: "x",
          routes: [],
          family: "m_vecPlayerTeamData.N.m_unFowTeam",
        },
        // A LEAF-index family: the placeholder ITSELF is the last segment,
        // so the bare leaf must be recovered after stripping it, not by
        // taking the raw last segment ("N").
        m_vecEventsForDisplay: {
          provenance: "measured",
          evidence: "x",
          routes: [],
          family: "m_vecEventsForDisplay.N",
        },
      },
      coveredGroups: [REAL_COLLAPSE_GROUP],
    });
    expect(report.ratchetViolations).toEqual([]);
  });

  it("a minted-but-undescribed name outside every covered group is never scanned for the ratchet", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: {
        field_a: VALID_UNDECIDABLE,
        field_c: {}, // no provenance — not a "recorded" name
      },
      coveredGroups: [GROUP],
    });
    expect(report.ratchetViolations).toEqual([]);
  });

  it("a 100%-undecidable input produces zero forward, ratchet or build-drift violations — no opacity ceiling exists", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: { field_a: VALID_UNDECIDABLE },
      coveredGroups: [GROUP],
    });
    expect(report.undecidableCount).toBe(report.totalGraded);
    expect(report.forwardViolations).toEqual([]);
    expect(report.ratchetViolations).toEqual([]);
    expect(report.buildDriftViolations).toEqual([]);
  });
});

describe("auditMeanings — D-16 build drift", () => {
  const DESCRIBED_AT_BUILD_100: DescriptionEntry = {
    ...VALID_UNDECIDABLE,
    lastSeenBuild: 100,
  };

  it("an unacknowledged name arriving in a build newer than every described entry is a violation naming the build and the name", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a", "new_field"]),
      descriptionFields: {
        field_a: DESCRIBED_AT_BUILD_100,
        new_field: { lastSeenBuild: 200 }, // no provenance — not yet graded
      },
      coveredGroups: [GROUP],
    });
    expect(report.buildDriftViolations).toHaveLength(1);
    expect(report.buildDriftViolations[0]?.kind).toBe(
      "unacknowledgedNewBuildName",
    );
    expect(report.buildDriftViolations[0]?.message).toContain("200");
    expect(report.buildDriftViolations[0]?.message).toContain("new_field");
  });

  it("the same input with a matching acknowledgement exits clean", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a", "new_field"]),
      descriptionFields: {
        field_a: DESCRIBED_AT_BUILD_100,
        new_field: { lastSeenBuild: 200 },
      },
      coveredGroups: [GROUP],
      acknowledgements: [
        {
          build: 200,
          layer: "combatLog",
          appeared: ["new_field"],
          disappeared: [],
          signatureRows: [],
          date: "2026-08-31",
          reason: "known Valve build bump, referee pending",
        },
      ],
    });
    expect(report.buildDriftViolations).toEqual([]);
  });

  it("an acknowledgement naming a name that is no longer new returns stale — the pause self-falsifies", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: { field_a: DESCRIBED_AT_BUILD_100 },
      coveredGroups: [GROUP],
      acknowledgements: [
        {
          build: 150,
          layer: "combatLog",
          appeared: ["a_name_no_longer_new"],
          disappeared: [],
          signatureRows: [],
          date: "2026-08-31",
          reason: "was true once",
        },
      ],
    });
    expect(report.buildDriftViolations).toHaveLength(1);
    expect(report.buildDriftViolations[0]?.kind).toBe("stale");
    expect(report.buildDriftViolations[0]?.message).toContain("stale");
  });

  it("an acknowledgement with a blank reason returns reasonless, checked BEFORE staleness", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a"]),
      descriptionFields: { field_a: DESCRIBED_AT_BUILD_100 },
      coveredGroups: [GROUP],
      acknowledgements: [
        {
          build: 150,
          layer: "combatLog",
          // also names a difference that no longer matches (would be
          // "stale" on its own) — the blank reason must win the ordering.
          appeared: ["a_name_no_longer_new"],
          disappeared: [],
          signatureRows: [],
          date: "2026-08-31",
          reason: "   ",
        },
      ],
    });
    expect(report.buildDriftViolations).toHaveLength(1);
    expect(report.buildDriftViolations[0]?.kind).toBe("reasonless");
  });

  it("no described entry carries a lastSeenBuild — nothing is graded as build drift yet", () => {
    const report = auditMeanings({
      inventoryNames: new Set(["field_a", "new_field"]),
      descriptionFields: {
        field_a: VALID_UNDECIDABLE, // no lastSeenBuild
        new_field: { lastSeenBuild: 200 },
      },
      coveredGroups: [GROUP],
    });
    expect(report.buildDriftViolations).toEqual([]);
  });
});

describe("parseCoverageLedger", () => {
  const VALID_MARKDOWN = [
    "# Bars",
    "",
    "## Coverage ledger",
    "",
    "```json",
    JSON.stringify({
      coveredGroups: [
        {
          group: "combatlog:x",
          layer: "combatLog",
          since: "01.7-01",
          names: ["a"],
        },
      ],
    }),
    "```",
    "",
    "## Bars",
    "",
  ].join("\n");

  it("extracts coveredGroups from the ledger's own heading", () => {
    const groups = parseCoverageLedger(VALID_MARKDOWN);
    expect(groups).toEqual([
      {
        group: "combatlog:x",
        layer: "combatLog",
        since: "01.7-01",
        names: ["a"],
      },
    ]);
  });

  it("throws when the heading is missing", () => {
    expect(() =>
      parseCoverageLedger("# Bars\n\nno ledger heading here\n"),
    ).toThrow(/Coverage ledger/);
  });

  it("throws when the heading's own section holds no fenced json block", () => {
    const markdown = [
      "## Coverage ledger",
      "",
      "prose, no fence",
      "",
      "## Bars",
    ].join("\n");
    expect(() => parseCoverageLedger(markdown)).toThrow(/fenced json/);
  });

  it("never locates a fence by position — a json fence under a LATER heading is ignored", () => {
    const markdown = [
      "## Coverage ledger",
      "",
      "prose, no fence here",
      "",
      "## The record shapes",
      "",
      "```json",
      '{ "unrelated": true }',
      "```",
      "",
    ].join("\n");
    expect(() => parseCoverageLedger(markdown)).toThrow(/fenced json/);
  });
});
