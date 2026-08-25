import { describe, expect, it } from "vitest";

import {
  auditFieldClaims,
  collectClaims,
  formatAuditReport,
} from "./docsFieldClaims";
import type { ClaimPatterns, ExistenceLookup } from "./docsFieldClaims";

const PATTERNS: ClaimPatterns = {
  property: /^m_[A-Za-z0-9_]+$/,
  type: /^DOTA_COMBATLOG_[A-Z_]+$/,
};

describe("collectClaims", () => {
  it("a backticked m_* token is a claim", () => {
    const claims = collectClaims({
      sources: [{ path: "docs/a.md", text: "Reads `m_iHealth` off the hero." }],
      patterns: PATTERNS,
    });
    expect(claims).toHaveLength(1);
    expect(claims[0]).toMatchObject({
      name: "m_iHealth",
      kind: "property",
      path: "docs/a.md",
    });
  });

  it("a backticked DOTA_COMBATLOG_* token is a claim", () => {
    const claims = collectClaims({
      sources: [
        { path: "docs/a.md", text: "The `DOTA_COMBATLOG_DAMAGE` type." },
      ],
      patterns: PATTERNS,
    });
    expect(claims).toHaveLength(1);
    expect(claims[0]).toMatchObject({
      name: "DOTA_COMBATLOG_DAMAGE",
      kind: "type",
    });
  });

  it("a snake_case wire name is NOT a claim", () => {
    const claims = collectClaims({
      sources: [{ path: "docs/a.md", text: "The `assist_player0` field." }],
      patterns: PATTERNS,
    });
    expect(claims).toHaveLength(0);
  });

  it("an un-backticked occurrence is NOT a claim", () => {
    const claims = collectClaims({
      sources: [
        {
          path: "docs/a.md",
          text: "m_iHealth is mentioned with no backticks.",
        },
      ],
      patterns: PATTERNS,
    });
    expect(claims).toHaveLength(0);
  });

  it("the block unit is a wrapped paragraph", () => {
    const text = [
      "This sentence names `m_iHealth`, and it wraps onto",
      "a second line that stays part of the same paragraph.",
      "",
      "A separate paragraph after a blank line.",
    ].join("\n");
    const claims = collectClaims({
      sources: [{ path: "docs/a.md", text }],
      patterns: PATTERNS,
    });
    expect(claims).toHaveLength(1);
    expect(claims[0]?.block).toBe(
      "This sentence names `m_iHealth`, and it wraps onto\n" +
        "a second line that stays part of the same paragraph.",
    );
  });

  it("the block unit of a table line is that one row", () => {
    const text = [
      "| Field | Note |",
      "| --- | --- |",
      "| `m_iHealth` | current health |",
      "| `m_iMaxHealth` | max health |",
    ].join("\n");
    const claims = collectClaims({
      sources: [{ path: "docs/a.md", text }],
      patterns: PATTERNS,
    });
    expect(claims).toHaveLength(2);
    expect(claims[0]?.block).toBe("| `m_iHealth` | current health |");
    expect(claims[1]?.block).toBe("| `m_iMaxHealth` | max health |");
  });
});

/** Builds an `ExistenceLookup` from two plain name sets, for test brevity. */
function existenceOf(
  observedProperties: Iterable<string>,
  observedTypes: Iterable<string>,
): ExistenceLookup {
  const properties = new Set(observedProperties);
  const types = new Set(observedTypes);
  return (name, kind) => {
    const has = kind === "property" ? properties.has(name) : types.has(name);
    return has ? "observed" : "absent";
  };
}

/**
 * Builds a three-way `ExistenceLookup` — the Task 3 shape, where a TYPE
 * name may additionally answer `declaredOnly`. Properties stay two-way
 * (`observed`/`absent`) — the same asymmetry the real `existence` closure
 * in `docsFieldAudit.ts` implements, since layer 2 has no declared column.
 */
function threeWayExistenceOf(params: {
  observedProperties?: Iterable<string>;
  observedTypes?: Iterable<string>;
  declaredOnlyTypes?: Iterable<string>;
}): ExistenceLookup {
  const properties = new Set(params.observedProperties ?? []);
  const observedTypes = new Set(params.observedTypes ?? []);
  const declaredOnlyTypes = new Set(params.declaredOnlyTypes ?? []);
  return (name, kind) => {
    if (kind === "property")
      return properties.has(name) ? "observed" : "absent";
    if (observedTypes.has(name)) return "observed";
    if (declaredOnlyTypes.has(name)) return "declaredOnly";
    return "absent";
  };
}

describe("auditFieldClaims", () => {
  it("a name in HISTORICAL produces no finding", () => {
    const claims = collectClaims({
      sources: [{ path: "docs/a.md", text: "`m_fGameTime` is gone." }],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: existenceOf([], []),
      historical: { m_fGameTime: "Valve stopped networking it" },
      absentByRecord: {},
    });
    expect(result.findings.size).toBe(0);
  });

  it("a name in ABSENT_BY_RECORD produces no finding", () => {
    const claims = collectClaims({
      sources: [{ path: "docs/a.md", text: "`m_hAbilities` does not exist." }],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: existenceOf([], []),
      historical: {},
      absentByRecord: { m_hAbilities: "does not exist on any class" },
    });
    expect(result.findings.size).toBe(0);
  });

  it("a name in neither and absent from existence produces a finding carrying every document that named it, sorted", () => {
    const claims = collectClaims({
      sources: [
        { path: "docs/b.md", text: "`m_iInvented` here too." },
        {
          path: "docs/a.md",
          text: "`m_iInvented` mentioned first alphabetically.",
        },
      ],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 2,
      patterns: PATTERNS,
      existence: existenceOf([], []),
      historical: {},
      absentByRecord: {},
    });
    expect(result.findings.size).toBe(1);
    expect(result.findings.get("m_iInvented")).toEqual([
      "docs/a.md",
      "docs/b.md",
    ]);
  });

  it("a name in ABSENT_BY_RECORD that existence reports as observed appears in resurrected", () => {
    const result = auditFieldClaims({
      claims: [],
      sourceCount: 0,
      patterns: PATTERNS,
      existence: existenceOf(["m_hAbilities"], []),
      historical: {},
      absentByRecord: { m_hAbilities: "does not exist on any class" },
    });
    expect(result.resurrected).toEqual(["m_hAbilities"]);
  });

  it("does not resurrect a name existence reports as absent", () => {
    const result = auditFieldClaims({
      claims: [],
      sourceCount: 0,
      patterns: PATTERNS,
      existence: existenceOf([], []),
      historical: {},
      absentByRecord: { m_hAbilities: "does not exist on any class" },
    });
    expect(result.resurrected).toEqual([]);
  });

  it("docCount and claimCount reflect the inputs, not just the finding count", () => {
    const claims = collectClaims({
      sources: [{ path: "docs/a.md", text: "`m_iHealth` `m_iHealth`" }],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 3,
      patterns: PATTERNS,
      existence: existenceOf(["m_iHealth"], []),
      historical: {},
      absentByRecord: {},
    });
    expect(result.docCount).toBe(3);
    expect(result.claimCount).toBe(2);
    expect(result.findings.size).toBe(0);
  });

  it("declared-only exists — no finding, even though it is not observed", () => {
    const claims = collectClaims({
      sources: [
        { path: "docs/a.md", text: "`DOTA_COMBATLOG_LOCATION` declared-only." },
      ],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: threeWayExistenceOf({
        declaredOnlyTypes: ["DOTA_COMBATLOG_LOCATION"],
      }),
      historical: {},
      absentByRecord: {},
    });
    expect(result.findings.size).toBe(0);
  });

  it("declared-only unmarked is a violation", () => {
    const claims = collectClaims({
      sources: [
        { path: "docs/a.md", text: "The `DOTA_COMBATLOG_LOCATION` type." },
      ],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: threeWayExistenceOf({
        declaredOnlyTypes: ["DOTA_COMBATLOG_LOCATION"],
      }),
      historical: {},
      absentByRecord: {},
    });
    expect(result.findings.size).toBe(0);
    expect(result.violations.get("DOTA_COMBATLOG_LOCATION")).toEqual([
      "docs/a.md",
    ]);
  });

  it("declared-only marked in the same paragraph is not a violation", () => {
    const claims = collectClaims({
      sources: [
        {
          path: "docs/a.md",
          text: "The `DOTA_COMBATLOG_LOCATION` type is declared-only.",
        },
      ],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: threeWayExistenceOf({
        declaredOnlyTypes: ["DOTA_COMBATLOG_LOCATION"],
      }),
      historical: {},
      absentByRecord: {},
    });
    expect(result.violations.size).toBe(0);
  });

  it("declared-only marked in the same table row is not a violation", () => {
    const claims = collectClaims({
      sources: [
        {
          path: "docs/a.md",
          text: "| `DOTA_COMBATLOG_LOCATION` | declared-only |",
        },
      ],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: threeWayExistenceOf({
        declaredOnlyTypes: ["DOTA_COMBATLOG_LOCATION"],
      }),
      historical: {},
      absentByRecord: {},
    });
    expect(result.violations.size).toBe(0);
  });

  it("declared-only marked in a DIFFERENT row of the same table IS a violation", () => {
    const text = [
      "| Type | Note |",
      "| `DOTA_COMBATLOG_LOCATION` | see next row |",
      "| n/a | declared-only |",
    ].join("\n");
    const claims = collectClaims({
      sources: [{ path: "docs/a.md", text }],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: threeWayExistenceOf({
        declaredOnlyTypes: ["DOTA_COMBATLOG_LOCATION"],
      }),
      historical: {},
      absentByRecord: {},
    });
    expect(result.violations.get("DOTA_COMBATLOG_LOCATION")).toEqual([
      "docs/a.md",
    ]);
  });

  it("the marker match is case-insensitive", () => {
    const claims = collectClaims({
      sources: [
        {
          path: "docs/a.md",
          text: "The `DOTA_COMBATLOG_LOCATION` type is DECLARED-ONLY.",
        },
      ],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: threeWayExistenceOf({
        declaredOnlyTypes: ["DOTA_COMBATLOG_LOCATION"],
      }),
      historical: {},
      absentByRecord: {},
    });
    expect(result.violations.size).toBe(0);
  });

  it("ABSENT_BY_RECORD suppresses a finding but NOT a violation — the skip bypasses existence only", () => {
    const claims = collectClaims({
      sources: [
        {
          path: "docs/a.md",
          text: "The `DOTA_COMBATLOG_LOCATION` type carries the location.",
        },
      ],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: threeWayExistenceOf({
        declaredOnlyTypes: ["DOTA_COMBATLOG_LOCATION"],
      }),
      historical: {},
      absentByRecord: { DOTA_COMBATLOG_LOCATION: "declared but not observed" },
    });
    expect(result.findings.size).toBe(0);
    expect(result.violations.get("DOTA_COMBATLOG_LOCATION")).toEqual([
      "docs/a.md",
    ]);
  });

  it("ABSENT_BY_RECORD plus the marker is clean — no finding, no violation", () => {
    const claims = collectClaims({
      sources: [
        {
          path: "docs/a.md",
          text: "The `DOTA_COMBATLOG_LOCATION` type, declared-only.",
        },
      ],
      patterns: PATTERNS,
    });
    const result = auditFieldClaims({
      claims,
      sourceCount: 1,
      patterns: PATTERNS,
      existence: threeWayExistenceOf({
        declaredOnlyTypes: ["DOTA_COMBATLOG_LOCATION"],
      }),
      historical: {},
      absentByRecord: { DOTA_COMBATLOG_LOCATION: "declared but not observed" },
    });
    expect(result.findings.size).toBe(0);
    expect(result.violations.size).toBe(0);
  });
});

describe("formatAuditReport", () => {
  it("renders the summary line and the success sentence when there are no findings", () => {
    const lines = formatAuditReport(
      {
        findings: new Map(),
        violations: new Map(),
        resurrected: [],
        docCount: 5,
        claimCount: 9,
      },
      { sourceLabel: "dump probe.dem.bz2", root: "/repo" },
    );
    expect(lines[0]).toBe(
      "5 docs, 9 replay-field claims, dump probe.dem.bz2, root /repo",
    );
    expect(lines).toContain("No doc names a field the dump does not carry.");
  });

  it("renders the findings header and the per-name doc list when there are findings", () => {
    const findings = new Map<string, string[]>([
      ["m_iInvented", ["docs/a.md", "docs/b.md"]],
    ]);
    const lines = formatAuditReport(
      {
        findings,
        violations: new Map(),
        resurrected: [],
        docCount: 5,
        claimCount: 9,
      },
      { sourceLabel: "dump probe.dem.bz2", root: "/repo" },
    );
    expect(
      lines.some((line) => line.includes("1 name(s) not in the dump:")),
    ).toBe(true);
    expect(
      lines.some(
        (line) =>
          line.includes("m_iInvented") && line.includes("docs/a.md, docs/b.md"),
      ),
    ).toBe(true);
  });

  it("renders the availability-violation header distinctly from the findings header", () => {
    const violations = new Map<string, string[]>([
      ["DOTA_COMBATLOG_LOCATION", ["docs/a.md"]],
    ]);
    const lines = formatAuditReport(
      {
        findings: new Map(),
        violations,
        resurrected: [],
        docCount: 5,
        claimCount: 9,
      },
      { sourceLabel: "inventory combatlog+entities", root: "/repo" },
    );
    expect(
      lines.some((line) =>
        line.includes("declared-only name(s) cited as available:"),
      ),
    ).toBe(true);
    expect(
      lines.some((line) => line.includes("name(s) not in the dump:")),
    ).toBe(false);
    expect(
      lines.some(
        (line) =>
          line.includes("DOTA_COMBATLOG_LOCATION") &&
          line.includes("docs/a.md"),
      ),
    ).toBe(true);
  });

  it("renders BOTH headers when violations and findings coexist", () => {
    const violations = new Map<string, string[]>([
      ["DOTA_COMBATLOG_LOCATION", ["docs/a.md"]],
    ]);
    const findings = new Map<string, string[]>([
      ["m_iInvented", ["docs/b.md"]],
    ]);
    const lines = formatAuditReport(
      {
        findings,
        violations,
        resurrected: [],
        docCount: 5,
        claimCount: 9,
      },
      { sourceLabel: "inventory combatlog+entities", root: "/repo" },
    );
    expect(
      lines.some((line) =>
        line.includes("declared-only name(s) cited as available:"),
      ),
    ).toBe(true);
    expect(
      lines.some((line) => line.includes("name(s) not in the dump:")),
    ).toBe(true);
  });
});
