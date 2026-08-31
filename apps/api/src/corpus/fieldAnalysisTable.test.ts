import { describe, expect, it } from "vitest";

import {
  buildExistenceIndex,
  buildFieldRecords,
  renderFieldAnalysisMarkdown,
  selectFieldRecords,
  summarizeByLayer,
  summarizeBySubject,
  summarizeByTier,
  type FieldAnalysisEntry,
  type RenderInput,
} from "./fieldAnalysisTable";

const META = {
  generatedOn: "2026-08-31",
  regenerateCommand: "pnpm replay:field-table",
  sourcePaths: ["docs/generated/replay-field-descriptions.json"],
};

function baseInput(fields: Record<string, FieldAnalysisEntry>): RenderInput {
  return {
    meta: META,
    descriptionFields: fields,
    existence: {},
    coveredGroups: [],
  };
}

describe("renderFieldAnalysisMarkdown — behavior bullet 1: determinism", () => {
  it("rendering the same input twice produces byte-identical output", () => {
    const fields: Record<string, FieldAnalysisEntry> = {
      z_field: {
        layer: "combatLog",
        description: "z field",
        provenance: "measured",
        evidence: "some evidence",
        family: "testFamily",
        routes: [],
        tier: null,
        subject: "player",
        subjectNote: "about the player",
      },
      a_field: {
        layer: "combatLog",
        description: "a field",
        provenance: "measured",
        evidence: "some evidence",
        family: "testFamily",
        routes: [],
        tier: null,
        subject: "enemy",
        subjectNote: "about the enemy",
      },
    };
    const input = baseInput(fields);
    const first = renderFieldAnalysisMarkdown(input);
    const second = renderFieldAnalysisMarkdown(input);
    expect(first).toEqual(second);

    // A fresh object literal (different reference, identical content) must
    // still render byte-identically — this is the git-diff-clean invariant
    // `pnpm replay:field-table` twice in a row relies on.
    const third = renderFieldAnalysisMarkdown(baseInput({ ...fields }));
    expect(third).toEqual(first);
  });
});

describe("renderFieldAnalysisMarkdown — behavior bullet 2: routes: [] renders subjectNote", () => {
  it("a row with an empty routes array renders its subjectNote in the route column, not a blank cell", () => {
    const fields: Record<string, FieldAnalysisEntry> = {
      no_route_field: {
        layer: "combatLog",
        description: "a self-consistency floor",
        provenance: "measured",
        evidence: "some evidence",
        family: "no_route_field",
        routes: [],
        tier: null,
        subject: "player",
        subjectNote: "UNIQUE_SUBJECT_NOTE_TEXT_FOR_ASSERTION",
      },
    };
    const markdown = renderFieldAnalysisMarkdown(baseInput(fields));
    const row = markdown
      .split("\n")
      .find(
        (line) => line.includes("`no_route_field`") && line.startsWith("|"),
      );
    expect(row).toBeDefined();
    expect(row).toContain("UNIQUE_SUBJECT_NOTE_TEXT_FOR_ASSERTION");
    // The route column is not left as a bare "—" once the subjectNote fills it.
    const cells = (row ?? "").split("|").map((cell) => cell.trim());
    // header order: | name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
    // cells[0] is empty (leading pipe); routes is cells[8].
    expect(cells[8]).toBe("UNIQUE_SUBJECT_NOTE_TEXT_FOR_ASSERTION");
  });

  it("a row with a non-empty routes array renders the route id and tier, not the subjectNote", () => {
    const fields: Record<string, FieldAnalysisEntry> = {
      routed_field: {
        layer: "combatLog",
        description: "carries a candidate route",
        provenance: "measured",
        evidence: "some evidence",
        family: "routed_field",
        routes: [
          {
            id: "some-route-id",
            statement: "does a thing",
            tier: 2,
            status: "candidate",
          },
        ],
        tier: 2,
        subject: "player",
        subjectNote: "SHOULD_NOT_APPEAR_IN_ROUTE_COLUMN",
      },
    };
    const markdown = renderFieldAnalysisMarkdown(baseInput(fields));
    const row = markdown
      .split("\n")
      .find((line) => line.includes("`routed_field`") && line.startsWith("|"));
    expect(row).toBeDefined();
    expect(row).toContain("some-route-id (tier 2)");
    const cells = (row ?? "").split("|").map((cell) => cell.trim());
    expect(cells[8]).not.toBe("SHOULD_NOT_APPEAR_IN_ROUTE_COLUMN");
  });
});

describe("renderFieldAnalysisMarkdown — behavior bullet 3: tier-4 route without a rule halts", () => {
  it("throws rather than rendering a tier-4 route with no rule", () => {
    const fields: Record<string, FieldAnalysisEntry> = {
      bad_field: {
        layer: "combatLog",
        description: "carries a tier-4 route with no rule",
        provenance: "measured",
        evidence: "some evidence",
        family: "bad_field",
        routes: [
          {
            id: "bad-tier4-route",
            statement: "a counterfactual with no referee",
            tier: 4,
            status: "candidate",
            // rule intentionally omitted
          },
        ],
        tier: 4,
        subject: "player",
        subjectNote: "n/a",
      },
    };
    expect(() => renderFieldAnalysisMarkdown(baseInput(fields))).toThrow(
      /tier 4 with no rule/,
    );
  });

  it("does not throw when the SAME tier-4 route carries a rule", () => {
    const fields: Record<string, FieldAnalysisEntry> = {
      good_field: {
        layer: "combatLog",
        description: "carries a tier-4 route with a rule",
        provenance: "measured",
        evidence: "some evidence",
        family: "good_field",
        routes: [
          {
            id: "good-tier4-route",
            statement: "a counterfactual with a referee",
            tier: 4,
            rule: "explicit rule text",
            status: "candidate",
          },
        ],
        tier: 4,
        subject: "player",
        subjectNote: "n/a",
      },
    };
    expect(() => renderFieldAnalysisMarkdown(baseInput(fields))).not.toThrow();
  });

  it("treats a literal `rule: null` (docs/REPLAY-FIELD-BARS.md's own documented no-rule form) the same as an omitted rule — never crashes on .trim() (01.7-10 regression)", () => {
    const fields: Record<string, FieldAnalysisEntry> = {
      null_rule_tier3: {
        layer: "entities",
        description: "a tier-3 route with rule literally null",
        provenance: "measured",
        evidence: "some evidence",
        family: "null_rule_tier3",
        routes: [
          {
            id: "null-rule-route",
            statement: "a candidate route with no rule yet",
            tier: 3,
            rule: null,
            status: "candidate",
          },
        ],
        tier: 3,
        subject: "player",
        subjectNote: "n/a",
      },
    };
    let rendered = "";
    expect(() => {
      rendered = renderFieldAnalysisMarkdown(baseInput(fields));
    }).not.toThrow();
    expect(rendered).toContain("null-rule-route (tier 3)");
    expect(rendered).not.toContain("rule: null");
  });

  it("still throws for a tier-4 route whose rule is literally null, not just omitted", () => {
    const fields: Record<string, FieldAnalysisEntry> = {
      null_rule_tier4: {
        layer: "entities",
        description: "a tier-4 route with rule literally null",
        provenance: "measured",
        evidence: "some evidence",
        family: "null_rule_tier4",
        routes: [
          {
            id: "bad-tier4-null-rule",
            statement: "a counterfactual with a null rule",
            tier: 4,
            rule: null,
            status: "candidate",
          },
        ],
        tier: 4,
        subject: "player",
        subjectNote: "n/a",
      },
    };
    expect(() => renderFieldAnalysisMarkdown(baseInput(fields))).toThrow(
      /tier 4 with no rule/,
    );
  });
});

describe("renderFieldAnalysisMarkdown — required document sections", () => {
  it("carries a GENERATED header, all four required sections, and the by-subject summary", () => {
    const fields: Record<string, FieldAnalysisEntry> = {
      field_one: {
        layer: "combatLog",
        description: "d1",
        provenance: "undecidable",
        family: "field_one",
        routes: [],
        tier: null,
        subject: "neutral",
        subjectNote: "n/a",
        evidence: {
          refereeAttempted: "probe:example",
          rung: 1,
          number: "50% (5/10)",
          recordedIn: "docs/DATA-VERDICTS.md § Corpses",
        },
      },
    };
    const markdown = renderFieldAnalysisMarkdown(baseInput(fields));
    expect(markdown).toContain("GENERATED");
    expect(markdown).toContain("pnpm replay:field-table");
    expect(markdown).toContain("## Summary");
    expect(markdown).toContain("## Fields");
    expect(markdown).toContain("## Undecidable");
    expect(markdown).toMatch(/subject/i);
    for (const subject of [
      "player",
      "ally",
      "enemy",
      "pair",
      "team",
      "neutral",
    ]) {
      expect(markdown).toContain(`| ${subject} |`);
    }
  });
});

describe("buildExistenceIndex", () => {
  it("keys combat-log types under the type: namespace and reads observed from null-vs-object", () => {
    const index = buildExistenceIndex({
      combatLog: {
        fields: {
          some_field: { declared: true, observed: {}, read: true },
          never_observed_field: { declared: true, observed: null, read: false },
        },
        types: {
          DOTA_COMBATLOG_EXAMPLE: { declared: true, observed: {}, read: true },
        },
      },
      entities: { classes: {} },
    });
    expect(index.some_field).toEqual({
      declared: true,
      observed: true,
      read: true,
    });
    expect(index.never_observed_field).toEqual({
      declared: true,
      observed: false,
      read: false,
    });
    expect(index["type:DOTA_COMBATLOG_EXAMPLE"]).toEqual({
      declared: true,
      observed: true,
      read: true,
    });
  });

  it("extracts m_-prefixed segments from entity propertyNames paths with no declared column", () => {
    const index = buildExistenceIndex({
      combatLog: { fields: {}, types: {} },
      entities: {
        classes: {
          SomeClass: {
            propertyNames: ["CBodyComponent.m_exampleProperty", "0000.m_other"],
          },
        },
      },
    });
    expect(index.m_exampleProperty).toEqual({
      declared: null,
      observed: true,
      read: null,
    });
    expect(index.m_other).toEqual({
      declared: null,
      observed: true,
      read: null,
    });
    expect(index.CBodyComponent).toBeUndefined();
  });
});

describe("buildFieldRecords + selectFieldRecords — the shared source the CLI reuses", () => {
  const fields: Record<string, FieldAnalysisEntry> = {
    player_field: {
      layer: "combatLog",
      provenance: "measured",
      family: "player_field",
      routes: [],
      tier: null,
      subject: "player",
      subjectNote: "n/a",
    },
    enemy_field: {
      layer: "combatLog",
      provenance: "undecidable",
      family: "enemy_field",
      routes: [],
      tier: null,
      subject: "enemy",
      subjectNote: "n/a",
      evidence: {
        refereeAttempted: "probe:example",
        rung: 1,
        number: "10%",
        recordedIn: "docs/DATA-VERDICTS.md § Corpses",
      },
    },
    ungraded_entity_field: {
      layer: "entities",
    },
  };

  it("selectFieldRecords filters by subject", () => {
    const records = buildFieldRecords({
      descriptionFields: fields,
      existence: {},
    });
    const enemyOnly = selectFieldRecords(records, { subject: "enemy" });
    expect(enemyOnly.map((r) => r.name)).toEqual(["enemy_field"]);
  });

  it("selectFieldRecords filters by undecidableOnly", () => {
    const records = buildFieldRecords({
      descriptionFields: fields,
      existence: {},
    });
    const undecidable = selectFieldRecords(records, { undecidableOnly: true });
    expect(undecidable.map((r) => r.name)).toEqual(["enemy_field"]);
  });

  it("selectFieldRecords filters by layer", () => {
    const records = buildFieldRecords({
      descriptionFields: fields,
      existence: {},
    });
    const entities = selectFieldRecords(records, { layer: "entities" });
    expect(entities.map((r) => r.name)).toEqual(["ungraded_entity_field"]);
  });

  it("an ungraded entry has family equal to its own name and no subject", () => {
    const records = buildFieldRecords({
      descriptionFields: fields,
      existence: {},
    });
    const ungraded = records.find((r) => r.name === "ungraded_entity_field");
    expect(ungraded?.family).toBe("ungraded_entity_field");
    expect(ungraded?.subject).toBeUndefined();
    expect(ungraded?.provenance).toBeUndefined();
  });
});

describe("summarizeByLayer / summarizeBySubject / summarizeByTier", () => {
  const fields: Record<string, FieldAnalysisEntry> = {
    a: {
      layer: "combatLog",
      provenance: "measured",
      family: "a",
      routes: [],
      tier: null,
      subject: "player",
      subjectNote: "n/a",
    },
    b: {
      layer: "combatLog",
      provenance: "undecidable",
      family: "b",
      routes: [],
      tier: null,
      subject: "enemy",
      subjectNote: "n/a",
      evidence: {
        refereeAttempted: "probe:example",
        rung: 1,
        number: "10%",
        recordedIn: "docs/DATA-VERDICTS.md § Corpses",
      },
    },
    c: { layer: "entities" },
  };

  it("summarizeByLayer counts described (any provenance) and undecidable as a subset", () => {
    const records = buildFieldRecords({
      descriptionFields: fields,
      existence: {},
    });
    const summary = summarizeByLayer(records);
    const combatLog = summary.find((row) => row.layer === "combatLog");
    expect(combatLog).toEqual({
      layer: "combatLog",
      names: 2,
      described: 2,
      undecidable: 1,
      noRouteWithReason: 2,
    });
    const entities = summary.find((row) => row.layer === "entities");
    expect(entities).toEqual({
      layer: "entities",
      names: 1,
      described: 0,
      undecidable: 0,
      noRouteWithReason: 0,
    });
  });

  it("summarizeBySubject lists every subject-enum member with a count and shared denominator", () => {
    const records = buildFieldRecords({
      descriptionFields: fields,
      existence: {},
    });
    const summary = summarizeBySubject(records);
    const subjects = summary.map((row) => row.subject);
    expect(subjects).toEqual([
      "player",
      "ally",
      "enemy",
      "pair",
      "team",
      "neutral",
      "not yet graded",
    ]);
    for (const row of summary) expect(row.total).toBe(3);
    expect(summary.find((row) => row.subject === "player")?.count).toBe(1);
    expect(summary.find((row) => row.subject === "enemy")?.count).toBe(1);
    expect(summary.find((row) => row.subject === "not yet graded")?.count).toBe(
      1,
    );
  });

  it("summarizeByTier reports zero everywhere when no routes exist yet", () => {
    const records = buildFieldRecords({
      descriptionFields: fields,
      existence: {},
    });
    const { byTier, tier4NamedRule, tier4Total } = summarizeByTier(records);
    for (const row of byTier) expect(row.names).toBe(0);
    expect(tier4NamedRule).toBe(0);
    expect(tier4Total).toBe(0);
  });
});
