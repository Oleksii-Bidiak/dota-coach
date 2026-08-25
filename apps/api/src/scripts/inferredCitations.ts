/**
 * SPEC-0090 §F — the fence's decision logic. Pure module, no I/O, so it can
 * be tested without a filesystem (`docsFieldAuditGate.test.ts` is the half
 * that spawns the real process; `inferredCitations.test.ts` is this half).
 *
 * «Cited as evidence» is defined NARROWLY and FROZEN in `EVIDENCE_POSITIONS`
 * — a backticked `m_*`/`DOTA_COMBATLOG_*` token inside one of five frozen
 * positions. The same narrowness reasoning `docsFieldAudit.ts`'s own
 * docstring gives for its own token regexes: "a narrow check that fires
 * honestly beats a broad one nobody trusts". A name OUTSIDE every position
 * produces NO finding — mentioning an unverified reading in ordinary prose
 * is allowed; leaning on it as if it were checked is not.
 */

/** One frozen evidence position, transcribed from SPEC-0090 §F. */
export type EvidencePosition =
  | { kind: "heading"; heading: string; reason: string }
  | { kind: "linePattern"; pattern: RegExp; reason: string };

/**
 * The five positions SPEC-0090 §F freezes. Heading positions match the
 * CURRENT level-2 (`## `) section a line sits in — a deeper subheading
 * (`### `) does not exit the enclosing level-2 section. Transcribed from the
 * literal heading strings in `docs/specs/TEMPLATE.md` and `docs/adr/TEMPLATE.md`,
 * never re-typed from memory.
 */
export const EVIDENCE_POSITIONS: readonly EvidencePosition[] = [
  {
    kind: "heading",
    heading: "## Acceptance criteria (testable)",
    reason:
      "a criterion states what will be checked — an unverified name there presents itself as ready to test",
  },
  {
    kind: "heading",
    heading:
      "## Verification protocol (required for any new insight source / detector)",
    reason:
      "the bar, kill rule and control a spec pre-registers — an unverified name there is a foundation nobody checked",
  },
  {
    kind: "heading",
    heading: "## Data & dependencies",
    reason: "the section that states which fields a feature is built ON",
  },
  {
    kind: "heading",
    heading: "## Decision",
    reason:
      "an ADR's own decision section — what was actually decided, not merely considered",
  },
  {
    kind: "linePattern",
    pattern: /\b(Verified|Measured|Source|Evidence):/i,
    reason: "a line that announces itself as evidence is one by its own words",
  },
];

/** The SAME two token regexes `docsFieldAudit.ts` already uses — never
 * widened, re-declared identically here rather than imported from a
 * top-level-executing script. */
const PROPERTY_PATTERN = /^m_[A-Za-z0-9_]+$/;
const TYPE_PATTERN = /^DOTA_COMBATLOG_[A-Z_]+$/;
const TOKEN_PATTERN = /`([^`\n]+)`/g;

function isClaimToken(name: string): boolean {
  return PROPERTY_PATTERN.test(name) || TYPE_PATTERN.test(name);
}

/** One finding: `name` cited inside `position` (a human-readable label —
 * the heading text, or "explicit evidence marker line") in `path`. */
export interface InferredCitationFinding {
  name: string;
  path: string;
  position: string;
}

/**
 * Walks `docText` line by line, tracking the enclosing level-2 heading, and
 * returns a finding for every (name, position) pair where a backticked
 * `m_*`/`DOTA_COMBATLOG_*` token in `inferredNames` sits inside one of
 * `EVIDENCE_POSITIONS`. A name cited in TWO different evidence positions
 * produces TWO findings; the same name cited twice within the SAME position
 * produces one (deduplicated) finding, so a doc with three sentences in one
 * section does not print the same warning three times.
 */
export function findInferredCitations(
  docText: string,
  relativePath: string,
  inferredNames: ReadonlySet<string>,
): InferredCitationFinding[] {
  const findings: InferredCitationFinding[] = [];
  const seen = new Set<string>();
  let currentH2 = "";

  for (const line of docText.split(/\r?\n/)) {
    if (/^## /.test(line)) currentH2 = line.trimEnd();

    const activePositions: string[] = [];
    for (const position of EVIDENCE_POSITIONS) {
      if (position.kind === "heading" && currentH2 === position.heading) {
        activePositions.push(position.heading);
      }
      if (position.kind === "linePattern" && position.pattern.test(line)) {
        activePositions.push("explicit evidence marker line");
      }
    }
    if (activePositions.length === 0) continue;

    for (const match of line.matchAll(TOKEN_PATTERN)) {
      const name = match[1];
      if (name === undefined) continue;
      if (!isClaimToken(name)) continue;
      if (!inferredNames.has(name)) continue;
      for (const position of activePositions) {
        const key = `${name}${relativePath}${position}`;
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({ name, path: relativePath, position });
      }
    }
  }

  return findings;
}
