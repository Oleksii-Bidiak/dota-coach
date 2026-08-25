import { describe, expect, it } from "vitest";

import { EVIDENCE_POSITIONS, findInferredCitations } from "./inferredCitations";

/**
 * The pure half of SPEC-0090 §F's fence (`docsFieldAuditGate.test.ts` is the
 * half that watches the real gate fail). Covers every frozen evidence
 * position, the no-finding cases the narrowness depends on, and the
 * two-positions-two-findings shape.
 */
describe("findInferredCitations", () => {
  const inferredNames = new Set([
    "m_bActivated",
    "DOTA_COMBATLOG_FIXTURE_ONLY",
  ]);

  it("finds a citation inside the Acceptance criteria heading", () => {
    const doc = [
      "## Acceptance criteria (testable)",
      "",
      "- Given `m_bActivated` is true, when read, then it fires.",
    ].join("\n");
    const findings = findInferredCitations(
      doc,
      "docs/specs/0001-example.md",
      inferredNames,
    );
    expect(findings).toEqual([
      {
        name: "m_bActivated",
        path: "docs/specs/0001-example.md",
        position: "## Acceptance criteria (testable)",
      },
    ]);
  });

  it("finds a citation inside the Verification protocol heading", () => {
    const doc = [
      "## Verification protocol (required for any new insight source / detector)",
      "",
      "The bar cites `m_bActivated` directly.",
    ].join("\n");
    const findings = findInferredCitations(
      doc,
      "docs/specs/0001-example.md",
      inferredNames,
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]?.position).toBe(
      "## Verification protocol (required for any new insight source / detector)",
    );
  });

  it("finds a citation inside the Data & dependencies heading", () => {
    const doc = ["## Data & dependencies", "", "Reads `m_bActivated`."].join(
      "\n",
    );
    const findings = findInferredCitations(
      doc,
      "docs/specs/0001-example.md",
      inferredNames,
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]?.position).toBe("## Data & dependencies");
  });

  it("finds a citation inside an ADR's Decision heading", () => {
    const doc = ["## Decision", "", "We decided to read `m_bActivated`."].join(
      "\n",
    );
    const findings = findInferredCitations(
      doc,
      "docs/adr/0001-example.md",
      inferredNames,
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]?.position).toBe("## Decision");
  });

  it("finds a citation on a line carrying an explicit evidence marker, in ordinary prose", () => {
    const doc = [
      "## Some other heading",
      "",
      "Verified: `m_bActivated` behaves this way.",
    ].join("\n");
    const findings = findInferredCitations(doc, "docs/notes.md", inferredNames);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.position).toBe("explicit evidence marker line");
  });

  it("produces NO finding for the same name in ordinary prose outside every position", () => {
    const doc = [
      "## Some other heading",
      "",
      "The field `m_bActivated` is named this way.",
    ].join("\n");
    const findings = findInferredCitations(doc, "docs/notes.md", inferredNames);
    expect(findings).toEqual([]);
  });

  it("produces NO finding for a name that is not in inferredNames", () => {
    const doc = [
      "## Acceptance criteria (testable)",
      "",
      "- Given `m_iHealth` is read, then it fires.",
    ].join("\n");
    const findings = findInferredCitations(
      doc,
      "docs/specs/0001-example.md",
      inferredNames,
    );
    expect(findings).toEqual([]);
  });

  it("produces NO finding for a token neither regex matches", () => {
    const doc = [
      "## Acceptance criteria (testable)",
      "",
      "- Given `some_wire_field` is read, then it fires.",
    ].join("\n");
    const findings = findInferredCitations(
      doc,
      "docs/specs/0001-example.md",
      new Set(["some_wire_field"]),
    );
    expect(findings).toEqual([]);
  });

  it("a name appearing in two positions produces two findings", () => {
    const doc = [
      "## Acceptance criteria (testable)",
      "",
      "- Given `m_bActivated` is true, then it fires.",
      "",
      "## Data & dependencies",
      "",
      "Reads `m_bActivated` off the entity.",
    ].join("\n");
    const findings = findInferredCitations(
      doc,
      "docs/specs/0001-example.md",
      inferredNames,
    );
    expect(findings).toHaveLength(2);
    expect(findings.map((f) => f.position).sort()).toEqual(
      ["## Acceptance criteria (testable)", "## Data & dependencies"].sort(),
    );
  });

  it("does not exit the enclosing level-2 section on a deeper subheading", () => {
    const doc = [
      "## Acceptance criteria (testable)",
      "",
      "### A sub-heading",
      "",
      "- Given `m_bActivated` is true, then it fires.",
    ].join("\n");
    const findings = findInferredCitations(
      doc,
      "docs/specs/0001-example.md",
      inferredNames,
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]?.position).toBe("## Acceptance criteria (testable)");
  });

  it("dedupes repeated citations of the same name within the SAME position", () => {
    const doc = [
      "## Acceptance criteria (testable)",
      "",
      "- Given `m_bActivated` is true, then it fires.",
      "- And `m_bActivated` stays true, then it still fires.",
    ].join("\n");
    const findings = findInferredCitations(
      doc,
      "docs/specs/0001-example.md",
      inferredNames,
    );
    expect(findings).toHaveLength(1);
  });

  it("matches the DOTA_COMBATLOG_ type token pattern too", () => {
    const doc = [
      "## Decision",
      "",
      "We cite `DOTA_COMBATLOG_FIXTURE_ONLY` as the trigger type.",
    ].join("\n");
    const findings = findInferredCitations(
      doc,
      "docs/adr/0001-example.md",
      inferredNames,
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]?.name).toBe("DOTA_COMBATLOG_FIXTURE_ONLY");
  });

  it("EVIDENCE_POSITIONS carries exactly five frozen positions, each with a reason", () => {
    expect(EVIDENCE_POSITIONS).toHaveLength(5);
    for (const position of EVIDENCE_POSITIONS) {
      expect(position.reason.length).toBeGreaterThan(0);
    }
  });
});
