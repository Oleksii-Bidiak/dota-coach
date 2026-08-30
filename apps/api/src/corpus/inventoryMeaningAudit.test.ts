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
      { group: GROUP.group, covered: 1, total: 1 },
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
