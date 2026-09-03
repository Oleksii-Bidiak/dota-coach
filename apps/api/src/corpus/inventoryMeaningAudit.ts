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
 *
 * **D-16 (01.7-03) — build drift.** A name whose `lastSeenBuild` (a MACHINE
 * field `replayDescribe.ts` refreshes on every run — see
 * `apps/api/src/scripts/replayDescribe.ts`) exceeds the highest build any
 * DESCRIBED entry in the whole artifact carries, and which has no meaning
 * yet, is a new-build arrival: it goes RED unless an
 * `InventoryAcknowledgement` row names it in `appeared` and that row still
 * verifies as `matching`. This reuses `apps/api/src/corpus/inventoryDrift.ts`'s
 * `applyAcknowledgements` — the same three-verdict falsifiability check
 * `pnpm replay:drift` already runs — rather than re-deriving a parallel
 * acknowledgement shape (the exact lesson `.claude/rules/frontend.md`
 * records about its own colour rule: a rule with nothing to fail is the
 * mistake).
 */

import {
  applyAcknowledgements,
  type AcknowledgementApplication,
} from "./inventoryDrift";
import type { InventoryAcknowledgement } from "./inventoryMerge";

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
  /** D-16 — the machine field `replayDescribe.ts` refreshes on every run:
   * the highest build integer this name has ever been observed on. Absent
   * on an entry the generator has never minted from a fresh census. */
  lastSeenBuild?: number;
}

export type MeaningVerdict =
  | "described"
  | "undecidable"
  | "missingMeaning"
  | "missingRouteDecision"
  | "malformedUndecidable"
  | "tier4WithoutRule"
  | "unacknowledgedNewBuildName";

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

/** D-16 — a build-drift problem: either a name that arrived in a build
 * newer than any DESCRIBED entry carries and has no matching acknowledgement
 * ("unacknowledgedNewBuildName"), or an acknowledgement row that has stopped
 * verifying against the current set of candidates ("stale"/"reasonless",
 * `apps/api/src/corpus/inventoryDrift.ts`'s own `AcknowledgementVerdict`
 * vocabulary — reused, not re-derived). */
export interface BuildDriftViolation {
  kind: "unacknowledgedNewBuildName" | "stale" | "reasonless";
  message: string;
}

/** D-18 (01.7-03) — per-group breakdown for the analysis-table sittings.
 * `described` and `undecidable` are MUTUALLY EXCLUSIVE (a name is either a
 * concrete verdict or an honest refusal, never both) and both are counted
 * against the SAME `total` — never a bare number. `covered` is kept for the
 * pre-01.7-03 callers (`described + undecidable`). */
export interface GroupCoverage {
  group: string;
  layer: string;
  described: number;
  undecidable: number;
  covered: number;
  total: number;
}

export interface MeaningAuditReport {
  perName: NameVerdict[];
  forwardViolations: NameVerdict[];
  ratchetViolations: RatchetViolation[];
  buildDriftViolations: BuildDriftViolation[];
  byGroup: GroupCoverage[];
  undecidableCount: number;
  totalGraded: number;
  /** D-18 — whole-artifact figures, NEVER scoped to `coveredGroups`: every
   * name the descriptions artifact has ever minted carries an opinion on
   * this pair. `overallDescribedCount` follows this repo's existing
   * `describedCount` convention (`replayDescribe.ts`) — ANY provenance tag,
   * `"undecidable"` included — so `overallUndecidableCount` is a SUBSET of
   * it, never a sibling bucket. This is a RATE, printed for the D-18
   * sittings to read, never a gate (D-07). */
  overallDescribedCount: number;
  overallUndecidableCount: number;
  inventoryNameTotal: number;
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
  /** D-16 — every acknowledgement row carried by the inventory layer files
   * (`docs/generated/replay-inventory-{combatlog,entities,messages}.json`'s
   * own top-level `acknowledgements` key), merged across layers. Optional
   * and defaults to none, so a caller that predates D-16 (every existing
   * test in this file) keeps working unchanged. */
  acknowledgements?: readonly InventoryAcknowledgement[];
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

/**
 * The same ledger, read from `docs/generated/field-coverage-ledger.json`
 * instead of from a prose document's fenced block.
 *
 * The ledger was a 70 KB JSON block embedded in a 364 KB essay
 * (`docs/REPLAY-FIELD-BARS.md`), which made a hand-written document a
 * runtime dependency of this audit: the parser above had to locate the right
 * fence by heading because the file carries several. The block moved to a
 * real data file during the 2026-09-03 quarantine and the essay moved to
 * `docs/archive/registries/`. `parseCoverageLedger` above is kept because its
 * unit tests exercise the markdown form directly.
 */
export function parseCoverageLedgerJson(json: string): CoveredGroup[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    throw new Error(
      "the coverage-ledger artifact does not parse: " +
        (error as Error).message,
    );
  }
  const coveredGroups = (parsed as { coveredGroups?: unknown }).coveredGroups;
  if (!Array.isArray(coveredGroups)) {
    throw new Error("the coverage-ledger artifact has no coveredGroups array");
  }
  return coveredGroups as CoveredGroup[];
}

/** `"combatlog:modifierEvent.stateBooleans"` -> `"modifierEvent.stateBooleans"`
 * — the family key a `DescriptionEntry.family` value is compared against. */
function familyKeyOf(group: string): string {
  const separator = group.indexOf(":");
  return separator === -1 ? group : group.slice(separator + 1);
}

/**
 * The bare terminal NAME a collapsed `family` value ultimately describes —
 * `entityFamilyCollapse.ts`'s own `FAMILY_INDEX_PLACEHOLDER` (`.N`) stripped
 * out, then the last remaining dot-segment. `"m_bGamePaused"` (a no-op
 * collapse, no placeholder) -> `"m_bGamePaused"` unchanged. `"m_vecPlayerTeamData.N.m_iKills"`
 * (a CONTAINER-index family, D-02's real collapse) -> `"m_iKills"`.
 * `"m_vecEventsForDisplay.N"` (a LEAF-index family, the placeholder IS the
 * last segment) -> `"m_vecEventsForDisplay"`.
 *
 * **Bug found and fixed 01.7-10.** `01.7-09`'s own ratchet fix declared
 * every covered group's bare `names[]` as valid family keys, alongside the
 * group's derived key — correct for a NO-OP collapse (`entities:gameRules`,
 * where `family` legitimately equals the bare name) but not yet exercised
 * against a REAL collapse: `entities:playerResource`'s 85 per-slot families
 * carry a `family` value like `m_vecPlayerTeamData.N.m_unFowTeam` — D-02's
 * own documented convention ("equal to the name itself when the name is its
 * own family... never when it is not") — which matched neither the group's
 * derived key (`"playerResource"`) nor any bare declared name exactly, and
 * every one of them tripped a false ratchet violation. This function is the
 * fix: a family is declared when THIS reduces to a declared bare name,
 * whether the collapse was a no-op or a real one.
 */
function terminalFamilySegment(family: string): string {
  const withoutPlaceholder = family
    .split(".")
    .filter((segment) => segment !== "N")
    .join(".");
  const segments = withoutPlaceholder.split(".");
  return segments.at(-1) ?? withoutPlaceholder;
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

/** D-16 — the highest `lastSeenBuild` among entries that already carry a
 * meaning (any provenance tag). `undefined` when no entry has been graded
 * yet, so a fresh artifact never treats every minted name as build drift. */
function highestDescribedBuild(
  descriptionFields: Record<string, DescriptionEntry>,
): number | undefined {
  let highest: number | undefined;
  for (const entry of Object.values(descriptionFields)) {
    if (entry.provenance === undefined) continue;
    if (typeof entry.lastSeenBuild !== "number") continue;
    if (highest === undefined || entry.lastSeenBuild > highest) {
      highest = entry.lastSeenBuild;
    }
  }
  return highest;
}

/** D-16 — every ungraded name whose own `lastSeenBuild` exceeds the highest
 * build any graded entry carries: a name that arrived after the last time
 * anyone looked. */
function buildDriftCandidates(
  descriptionFields: Record<string, DescriptionEntry>,
  baseline: number | undefined,
): Map<string, number> {
  const candidates = new Map<string, number>();
  if (baseline === undefined) return candidates;
  for (const [name, entry] of Object.entries(descriptionFields)) {
    if (entry.provenance !== undefined) continue; // already has a meaning
    if (typeof entry.lastSeenBuild !== "number") continue;
    if (entry.lastSeenBuild > baseline)
      candidates.set(name, entry.lastSeenBuild);
  }
  return candidates;
}

export function auditMeanings(input: AuditMeaningsInput): MeaningAuditReport {
  const perName: NameVerdict[] = [];
  const forwardViolations: NameVerdict[] = [];
  const byGroup: GroupCoverage[] = [];
  let undecidableCount = 0;
  let totalGraded = 0;

  for (const group of input.coveredGroups) {
    let described = 0;
    let groupUndecidable = 0;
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
      if (verdict === "undecidable") {
        undecidableCount += 1;
        groupUndecidable += 1;
      }
      if (verdict === "described") described += 1;
      if (verdict === "described" || verdict === "undecidable") {
        // covered — see below
      } else {
        forwardViolations.push(nameVerdict);
      }
    }
    byGroup.push({
      group: group.group,
      layer: group.layer,
      described,
      undecidable: groupUndecidable,
      covered: described + groupUndecidable,
      total: group.names.length,
    });
  }

  // The ratchet (D-14): any RECORDED name (carries a provenance tag) whose
  // `family` is not declared by ANY covered group is authored outside the
  // ledger's own coverage — a record cannot be authored around the gate.
  //
  // **Bug found and fixed 01.7-09.** A declared family was ONLY ever the
  // group's own derived key (`familyKeyOf`, e.g. `combatlog:deathHealAbilityCreep`
  // -> `deathHealAbilityCreep`) — correct for every group so far, because
  // every one of them covers MULTIPLE members that all share that ONE
  // family string (D-02's collapse is real work there). It breaks for a
  // group whose collapse is a NO-OP (D-02's OTHER documented case,
  // `entities:gameRules` — 139 `m_pGameRules.*` names, each its OWN family,
  // per the family-collapse rule's own words: "a name with no siblings
  // still carries a family key equal to its own name"). Every one of those
  // 139 records' `family` legitimately equals its OWN bare name, never the
  // shared string `"gameRules"` — so the group's single derived key could
  // never recognise any of them, and every one tripped a false ratchet
  // violation. Fixed by ALSO declaring every one of a group's own `names`
  // as a valid family key — harmless for a shared-family group (no record
  // there ever sets `family` to an individual member's own name instead of
  // the shared key), and exactly what a names-as-own-families group needs.
  const declaredFamilies = new Set(
    input.coveredGroups.flatMap((group) => [
      familyKeyOf(group.group),
      ...group.names,
    ]),
  );
  const namesByUndeclaredFamily = new Map<string, string[]>();
  for (const [name, entry] of Object.entries(input.descriptionFields)) {
    if (entry.provenance === undefined) continue;
    if (entry.family === undefined) continue;
    if (declaredFamilies.has(entry.family)) continue;
    if (declaredFamilies.has(terminalFamilySegment(entry.family))) continue;
    const names = namesByUndeclaredFamily.get(entry.family) ?? [];
    names.push(name);
    namesByUndeclaredFamily.set(entry.family, names);
  }
  const ratchetViolations: RatchetViolation[] = [
    ...namesByUndeclaredFamily.entries(),
  ].map(([family, names]) => ({ family, names }));

  // D-16 — build drift: a name arriving after the last graded build goes
  // RED unless an acknowledgement names it and still verifies.
  const buildDriftViolations: BuildDriftViolation[] = [];
  const baseline = highestDescribedBuild(input.descriptionFields);
  const candidates = buildDriftCandidates(input.descriptionFields, baseline);
  const acknowledgements = input.acknowledgements ?? [];
  const applied: AcknowledgementApplication = applyAcknowledgements(
    {
      appeared: [...candidates.keys()],
      disappeared: [],
      firedSignatureRows: [],
    },
    acknowledgements,
  );
  for (const name of applied.remainingAppeared) {
    buildDriftViolations.push({
      kind: "unacknowledgedNewBuildName",
      message:
        `unacknowledgedNewBuildName: "${name}" first seen in build ` +
        `${candidates.get(name) ?? "?"}, carries no meaning yet, and no ` +
        'acknowledgement names it in "appeared" ' +
        "(docs/REPLAY-FIELD-BARS.md).",
    });
  }
  for (const ack of applied.stale) {
    buildDriftViolations.push({
      kind: "stale",
      message:
        `acknowledgement is stale: build ${ack.build} named ` +
        `${JSON.stringify(ack.appeared)} in "appeared" (reason: ` +
        `"${ack.reason}"), but that difference no longer matches — the ` +
        "pause cannot become permanent.",
    });
  }
  for (const ack of applied.reasonless) {
    buildDriftViolations.push({
      kind: "reasonless",
      message:
        `acknowledgement is reasonless: build ${ack.build} carries a ` +
        "blank reason — a record with no reason records nothing.",
    });
  }

  // D-18 — whole-artifact figures, never scoped to `coveredGroups`.
  let overallDescribedCount = 0;
  let overallUndecidableCount = 0;
  for (const entry of Object.values(input.descriptionFields)) {
    if (entry.provenance === undefined) continue;
    overallDescribedCount += 1;
    if (entry.provenance === "undecidable") overallUndecidableCount += 1;
  }

  return {
    perName,
    forwardViolations,
    ratchetViolations,
    buildDriftViolations,
    byGroup,
    undecidableCount,
    totalGraded,
    overallDescribedCount,
    overallUndecidableCount,
    inventoryNameTotal: input.inventoryNames.size,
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
  if (report.buildDriftViolations.length > 0) {
    lines.push(
      `${report.buildDriftViolations.length} build-drift violation(s) (D-16):`,
    );
    for (const violation of report.buildDriftViolations) {
      lines.push(`  ${violation.message}`);
    }
  }

  // D-18 (01.7-03) — per-group breakdown for the analysis-table sittings.
  // Every number is printed as a PAIR with the group's own total, never bare.
  for (const group of report.byGroup) {
    lines.push(
      `${group.group} | ${group.layer} | described ${group.described}/${group.total} | ` +
        `undecidable ${group.undecidable}/${group.total} | total ${group.total}`,
    );
  }
  lines.push(
    `meaning: ${report.overallDescribedCount}/${report.inventoryNameTotal} of ` +
      "the whole inventory carry a meaning; undecidable: " +
      `${report.overallUndecidableCount}/${report.overallDescribedCount} of those`,
  );
  lines.push(
    "This is a RATE, not a completion or a gate — D-07 deliberately leaves " +
      "how often a field may honestly resist its referee unbounded, because " +
      "capping it would punish an accurate measurement of real opacity " +
      "instead of a wrong one.",
  );
  return lines;
}
