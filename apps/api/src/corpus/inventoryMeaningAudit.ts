/**
 * D-14/D-15 (01.7-01) — pure gate logic: does a name in a COVERED GROUP
 * carry a meaning, and a decision about a route? Answers the inverse
 * question `docsFieldClaims.ts` answers: that module walks doc-claim ->
 * inventory-existence; this one walks inventory-name -> description-presence.
 * No `node:` imports, no filesystem, no clock — every exported function
 * takes data and returns a verdict; all I/O lives in the sibling script
 * `apps/api/src/scripts/inventoryMeaningAudit.ts`.
 *
 * **Self-invalidation guard (D-14).** The DENOMINATOR for a covered group is
 * that group's own `names` array, frozen in `docs/REPLAY-FIELD-BARS.md` §
 * Coverage ledger — never a count derived from
 * `docs/generated/replay-field-descriptions.json`'s own key set. Adding
 * entries to the descriptions artifact for names outside every covered
 * group's `names` array changes NOTHING this module reports: the per-group
 * loop below never iterates `descriptionFields`'s own keys for its
 * numerator/denominator, only `group.names`.
 */

/** One group from `docs/REPLAY-FIELD-BARS.md` § Coverage ledger's fenced
 * JSON block, exactly as authored there. */
export interface CoveredGroup {
  group: string;
  layer: string;
  since: string;
  names: string[];
}

/** One candidate/pre-registered route on a `replay-field-descriptions.json`
 * entry (D-10/D-11/D-12). */
export interface RouteDecision {
  id: string;
  statement?: string;
  tier: number;
  rule?: string;
  status?: string;
}

/** The subset of a `replay-field-descriptions.json` entry this gate reads.
 * Every field is optional because a minted-but-ungraded name carries none
 * of them. */
export interface DescriptionEntry {
  provenance?: string;
  evidence?: unknown;
  family?: string;
  routes?: RouteDecision[];
  tier?: number | null;
  subject?: string;
  subjectNote?: string;
}

export type MeaningVerdict =
  | "described"
  | "undecidable"
  | "missingMeaning"
  | "missingRouteDecision"
  | "malformedUndecidable"
  | "tier4WithoutRule";

export interface NameVerdict {
  name: string;
  group: string;
  verdict: MeaningVerdict;
  reason?: string;
}

export interface RatchetViolation {
  family: string;
  names: string[];
}

export interface GroupCoverage {
  group: string;
  covered: number;
  total: number;
}

export interface MeaningAuditReport {
  perName: NameVerdict[];
  forwardViolations: NameVerdict[];
  ratchetViolations: RatchetViolation[];
  byGroup: GroupCoverage[];
  undecidableCount: number;
  totalGraded: number;
}

export interface AuditMeaningsInput {
  /** Every name the accumulated GENERATED inventory carries — combat-log
   * fields/types plus entity `m_`-prefixed property segments. Read but not
   * (yet) load-bearing for this phase's one group; carried through so a
   * future group defined by inventory membership rather than a hand-listed
   * `names` array has somewhere to read from. */
  inventoryNames: ReadonlySet<string>;
  descriptionFields: Record<string, DescriptionEntry>;
  coveredGroups: CoveredGroup[];
}

/**
 * Extracts the fenced `json` block under the `## Coverage ledger` HEADING —
 * scoped to that heading's own section (a line-anchored `/^## Coverage
 * ledger/m` match, sliced forward to the next `^## ` heading), NEVER to the
 * first fence in the file. `docs/REPLAY-FIELD-BARS.md` deliberately carries
 * `json`-tagged example fences under `## The record shapes` and one more
 * under `## Weak-class roster (frozen)`; locating by fence position would
 * silently read the wrong one the moment either section grows or moves.
 */
export function parseCoverageLedger(markdown: string): CoveredGroup[] {
  const headingMatch = /^## Coverage ledger$/m.exec(markdown);
  if (headingMatch === null) {
    throw new Error(
      "docs/REPLAY-FIELD-BARS.md has no '## Coverage ledger' heading",
    );
  }
  const rest = markdown.slice(headingMatch.index + headingMatch[0].length);
  const nextHeadingMatch = /^## /m.exec(rest);
  const section =
    nextHeadingMatch === null ? rest : rest.slice(0, nextHeadingMatch.index);
  const fenceMatch = /```json([\s\S]+?)```/.exec(section);
  if (fenceMatch === null || fenceMatch[1] === undefined) {
    throw new Error(
      "the '## Coverage ledger' section holds no fenced json block",
    );
  }
  const fenceContent = fenceMatch[1];
  let parsed: unknown;
  try {
    parsed = JSON.parse(fenceContent);
  } catch (error) {
    throw new Error(
      "the '## Coverage ledger' fenced json block does not parse: " +
        (error as Error).message,
    );
  }
  const coveredGroups = (parsed as { coveredGroups?: unknown }).coveredGroups;
  if (!Array.isArray(coveredGroups)) {
    throw new Error(
      "the '## Coverage ledger' block has no coveredGroups array",
    );
  }
  return coveredGroups as CoveredGroup[];
}

/** `"combatlog:modifierEvent.stateBooleans"` -> `"modifierEvent.stateBooleans"`
 * — the family key a `DescriptionEntry.family` value is compared against. */
function familyKeyOf(group: string): string {
  const separator = group.indexOf(":");
  return separator === -1 ? group : group.slice(separator + 1);
}

function isBlank(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

/** D-07: an `undecidable` entry's evidence must carry all four fields,
 * non-empty — `refereeAttempted`, `rung`, `number`, `recordedIn`. */
function undecidableEvidenceProblem(evidence: unknown): string | undefined {
  if (evidence === null || typeof evidence !== "object") {
    return "evidence is not an object";
  }
  const record = evidence as Record<string, unknown>;
  for (const field of ["refereeAttempted", "rung", "number", "recordedIn"]) {
    if (isBlank(record[field])) return `evidence.${field} is missing or blank`;
  }
  return undefined;
}

/** D-15 rule (a): the id of the first tier-4 route carrying no rule, or
 * `undefined` if every tier-4 route (if any) names one. */
function firstTier4RouteWithoutRule(
  routes: RouteDecision[] | undefined,
): string | undefined {
  for (const route of routes ?? []) {
    if (route.tier === 4 && isBlank(route.rule)) return route.id;
  }
  return undefined;
}

export function auditMeanings(input: AuditMeaningsInput): MeaningAuditReport {
  const perName: NameVerdict[] = [];
  const forwardViolations: NameVerdict[] = [];
  const byGroup: GroupCoverage[] = [];
  let undecidableCount = 0;
  let totalGraded = 0;

  for (const group of input.coveredGroups) {
    let covered = 0;
    for (const name of group.names) {
      totalGraded += 1;
      const entry = input.descriptionFields[name] as
        DescriptionEntry | undefined;
      let verdict: MeaningVerdict;
      let reason: string | undefined;

      if (entry === undefined || entry.provenance === undefined) {
        verdict = "missingMeaning";
        reason = "no description entry, or no provenance tag";
      } else if (entry.routes === undefined) {
        verdict = "missingRouteDecision";
        reason = "no routes decision (the routes key is absent)";
      } else if (entry.provenance === "undecidable") {
        const problem = undecidableEvidenceProblem(entry.evidence);
        const badRoute = firstTier4RouteWithoutRule(entry.routes);
        if (problem !== undefined) {
          verdict = "malformedUndecidable";
          reason = problem;
        } else if (badRoute !== undefined) {
          verdict = "tier4WithoutRule";
          reason = `route "${badRoute}" is tier 4 with no rule`;
        } else {
          verdict = "undecidable";
        }
      } else {
        const badRoute = firstTier4RouteWithoutRule(entry.routes);
        if (badRoute !== undefined) {
          verdict = "tier4WithoutRule";
          reason = `route "${badRoute}" is tier 4 with no rule`;
        } else {
          verdict = "described";
        }
      }

      const nameVerdict: NameVerdict = {
        name,
        group: group.group,
        verdict,
        reason,
      };
      perName.push(nameVerdict);
      if (verdict === "undecidable") undecidableCount += 1;
      if (verdict === "described" || verdict === "undecidable") {
        covered += 1;
      } else {
        forwardViolations.push(nameVerdict);
      }
    }
    byGroup.push({ group: group.group, covered, total: group.names.length });
  }

  // The ratchet (D-14): any RECORDED name (carries a provenance tag) whose
  // `family` is not declared by ANY covered group is authored outside the
  // ledger's own coverage — a record cannot be authored around the gate.
  const declaredFamilies = new Set(
    input.coveredGroups.map((group) => familyKeyOf(group.group)),
  );
  const namesByUndeclaredFamily = new Map<string, string[]>();
  for (const [name, entry] of Object.entries(input.descriptionFields)) {
    if (entry.provenance === undefined) continue;
    if (entry.family === undefined) continue;
    if (declaredFamilies.has(entry.family)) continue;
    const names = namesByUndeclaredFamily.get(entry.family) ?? [];
    names.push(name);
    namesByUndeclaredFamily.set(entry.family, names);
  }
  const ratchetViolations: RatchetViolation[] = [
    ...namesByUndeclaredFamily.entries(),
  ].map(([family, names]) => ({ family, names }));

  return {
    perName,
    forwardViolations,
    ratchetViolations,
    byGroup,
    undecidableCount,
    totalGraded,
  };
}

export function formatMeaningReport(report: MeaningAuditReport): string[] {
  const lines: string[] = [];
  for (const group of report.byGroup) {
    lines.push(`${group.group}: ${group.covered}/${group.total} covered`);
  }
  lines.push(
    report.totalGraded === 0
      ? "undecidable rate: 0/0 (n/a)"
      : `undecidable rate: ${report.undecidableCount}/${report.totalGraded} ` +
          `(${((report.undecidableCount / report.totalGraded) * 100).toFixed(1)}%)`,
  );
  if (report.forwardViolations.length > 0) {
    lines.push(`${report.forwardViolations.length} forward violation(s):`);
    for (const violation of report.forwardViolations) {
      lines.push(
        `  ${violation.name} (${violation.group}): ${violation.verdict} — ` +
          `${violation.reason ?? ""}`,
      );
    }
  }
  if (report.ratchetViolations.length > 0) {
    lines.push(`${report.ratchetViolations.length} ratchet violation(s):`);
    for (const violation of report.ratchetViolations) {
      lines.push(
        `  ratchet violation: family "${violation.family}" has recorded ` +
          `name(s) (${violation.names.join(", ")}) but is not declared in ` +
          "the coverage ledger.",
      );
    }
  }
  return lines;
}
