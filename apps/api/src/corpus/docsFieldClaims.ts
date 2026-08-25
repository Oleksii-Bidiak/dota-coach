/**
 * D-06 (`01.3-CONTEXT.md`; ADR-0025; Plan 14, `01.3-14-PLAN.md`) — the
 * audit's decision logic, extracted from `apps/api/src/scripts/docsFieldAudit.ts`
 * as a pure module so the semantics change (Task 3 of that plan) shows only
 * in this file's own diff, never tangled with the file I/O and process
 * control that stay in the script. Follows the split `streamManifest.ts`
 * already established in this directory: aggregation/formatting pure, I/O
 * in `apps/api/src/scripts/`.
 *
 * No `node:` imports, no filesystem, no clock, no DOM — every function here
 * receives data and returns a verdict. Every exported type states what an
 * absent value means; nothing is silently optional and there is no untyped
 * escape hatch.
 */

/** The two claim shapes the audit has ever recognised. */
export type ClaimKind = "property" | "type";

/** One document handed in for scanning — a reportable path and its raw text. */
export interface ClaimSource {
  path: string;
  text: string;
}

/**
 * The two token patterns the audit has EVER matched — literally unwidened
 * across Plan 14's whole semantics change (its own standing prohibition).
 * Declared ONCE, in `docsFieldAudit.ts`, and handed in here rather than
 * hardcoded a second time in this module, so there is exactly one place
 * either pattern could ever be edited.
 */
export interface ClaimPatterns {
  property: RegExp;
  type: RegExp;
}

/**
 * One backticked token this repo's own rule treats as a replay-field claim.
 *
 * `block` is the adjacency unit the claim sits in — a maximal run of
 * consecutive non-blank lines, except that a table row (a line starting
 * with `|`) is its own unit. Computed for every claim regardless of who
 * reads it: Task 1 of Plan 14 leaves this field UNUSED — the
 * availability-violation check that consumes it is Task 3's addition, and a
 * field nobody reads yet is exactly the kind of thing a later reader
 * deletes, so this comment states why it stays.
 */
export interface FieldClaim {
  name: string;
  kind: ClaimKind;
  path: string;
  block: string;
}

/**
 * Extracts every backticked token in `sources` that matches one of
 * `patterns`, in document order. A token matching neither pattern is not a
 * claim and is silently skipped — the audit has always been narrow on
 * purpose (`docsFieldAudit.ts`'s own docstring: "a narrow check that fires
 * honestly beats a broad one nobody trusts").
 */
export function collectClaims(params: {
  sources: ClaimSource[];
  patterns: ClaimPatterns;
}): FieldClaim[] {
  const claims: FieldClaim[] = [];
  const tokenPattern = /`([^`\n]+)`/g;
  for (const source of params.sources) {
    const { blocks, lineBlockIndex } = computeBlocksWithLineMap(source.text);
    for (const match of source.text.matchAll(tokenPattern)) {
      const name = match[1];
      // `noUncheckedIndexedAccess`: a group that did not participate is undefined.
      if (name === undefined) continue;
      const kind = classifyName(name, params.patterns);
      if (kind === undefined) continue;
      const index = match.index ?? 0;
      const line = lineIndexAt(source.text, index);
      const blockIndex = lineBlockIndex[line] ?? -1;
      const block = blockIndex >= 0 ? (blocks[blockIndex] ?? "") : "";
      claims.push({ name, kind, path: source.path, block });
    }
  }
  return claims;
}

/** `undefined` when `name` matches neither pattern — not a claim at all. */
function classifyName(
  name: string,
  patterns: ClaimPatterns,
): ClaimKind | undefined {
  if (patterns.property.test(name)) return "property";
  if (patterns.type.test(name)) return "type";
  return undefined;
}

/** Zero-based line number of the character at `index` within `text`. */
function lineIndexAt(text: string, index: number): number {
  let line = 0;
  for (let i = 0; i < index; i++) {
    if (text[i] === "\n") line++;
  }
  return line;
}

/**
 * Splits `text` into adjacency units — Plan 14's block rule — and records,
 * per LINE, which block index that line belongs to. A blank line ends a
 * run; a line starting with `|` is its own unit (a table row), so a marker
 * present in row 3 can never excuse an unmarked claim in row 40. Mirrors
 * `01.3-14-PLAN.md` Task 2/3's own block-splitting verify script exactly,
 * so the audit and the humans marking documents for it agree on the unit.
 */
function computeBlocksWithLineMap(text: string): {
  blocks: string[];
  lineBlockIndex: number[];
} {
  const lines = text.split(/\r?\n/);
  const blocks: string[] = [];
  const lineBlockIndex: number[] = new Array(lines.length).fill(-1);
  let currentLines: string[] = [];
  let currentStart = 0;

  const flush = (): void => {
    if (currentLines.length === 0) return;
    const blockIndex = blocks.length;
    blocks.push(currentLines.join("\n"));
    for (let i = currentStart; i < currentStart + currentLines.length; i++) {
      lineBlockIndex[i] = blockIndex;
    }
    currentLines = [];
  };

  lines.forEach((line, i) => {
    if (line.trim() === "") {
      flush();
    } else if (line.startsWith("|")) {
      flush();
      const blockIndex = blocks.length;
      blocks.push(line);
      lineBlockIndex[i] = blockIndex;
    } else {
      if (currentLines.length === 0) currentStart = i;
      currentLines.push(line);
    }
  });
  flush();

  return { blocks, lineBlockIndex };
}

/**
 * The answer an `ExistenceLookup` gives for one (name, kind) pair.
 *
 * `absent` — neither declared nor observed: the correct doc answer is "not
 * in the inventory". `observed` — some replay this repo has parsed carried
 * it; a doc may cite it as available. `declaredOnly` — the pinned proto
 * names it, no replay this repo holds has ever sent it; a doc may NAME it
 * but may not present it as available (D-06, `01.3-14-PLAN.md` Task 3).
 *
 * Since Task 3, `docsFieldAudit.ts` reads the accumulated three-column
 * inventory (`docs/generated/replay-inventory-combatlog.json` for combat-log
 * TYPES) and can produce all three answers there; entity PROPERTIES have no
 * declared column of their own (layer 2's `declared` is D-03's fixed string,
 * "unavailable — manta does not export the serializer") and so can only ever
 * answer `absent` or `observed` — never `declaredOnly`. Both facts live in
 * `docsFieldAudit.ts`'s own `existence` closure, not in this type.
 */
export type ExistenceAnswer = "absent" | "observed" | "declaredOnly";

export type ExistenceLookup = (
  name: string,
  kind: ClaimKind,
) => ExistenceAnswer;

export interface AuditFieldClaimsParams {
  claims: FieldClaim[];
  /** Total documents scanned — includes documents with zero claims. */
  sourceCount: number;
  patterns: ClaimPatterns;
  existence: ExistenceLookup;
  historical: Record<string, string>;
  absentByRecord: Record<string, string>;
}

/**
 * The literal marker a document uses to say "I name this on purpose,
 * knowing it is declared-only" (D-06, `01.3-14-PLAN.md` planner assumption
 * 1). Matched case-insensitively, as a plain substring of the claim's own
 * `block` — no verb list, no natural-language inference. Exported so
 * `docsFieldAudit.ts` and this module's tests read the identical literal
 * rather than two copies that could drift.
 */
export const DECLARED_ONLY_MARKER = "declared-only";

function blockCarriesMarker(block: string): boolean {
  return block.toLowerCase().includes(DECLARED_ONLY_MARKER);
}

export interface AuditFieldClaimsResult {
  /** Name -> sorted list of document paths naming it, for every claim answering `absent`. */
  findings: Map<string, string[]>;
  /**
   * Name -> sorted list of document paths naming it, for every claim
   * answering `declaredOnly` whose containing block does NOT carry the
   * `declared-only` marker (Task 3, `01.3-14-PLAN.md` Part 2) — passing off
   * "the proto declares this" as "the replay carries this". Always empty
   * when every caller-producible `ExistenceAnswer` is `absent`/`observed`
   * (Task 1's shape).
   */
  violations: Map<string, string[]>;
  /** Sorted `absentByRecord` names the source of truth now reports `observed`. */
  resurrected: string[];
  docCount: number;
  claimCount: number;
}

/**
 * The verdict. `existence` is a deliberately narrow interface — a lookup,
 * not a set — so the same function serves the one-replay dump (Task 1,
 * `absent`/`observed` only) and the accumulated three-column inventory
 * (Task 3, all three answers) without its own signature changing.
 *
 * `historical` and `absentByRecord` suppress the `absent` FINDING for a
 * name they cover — and ONLY that. A claim whose existence answer is
 * `declaredOnly` is checked for the marker regardless of `historical`/
 * `absentByRecord` membership (Task 3 Part 3, D-06): the skip bypasses the
 * EXISTENCE check alone, never the availability check, or the 25
 * `ABSENT_BY_RECORD` combat-log types would become 25 exemptions from the
 * new failure mode — inside the phase's own gate, on the phase's own list.
 */
export function auditFieldClaims(
  params: AuditFieldClaimsParams,
): AuditFieldClaimsResult {
  const {
    claims,
    sourceCount,
    patterns,
    existence,
    historical,
    absentByRecord,
  } = params;

  const resurrected: string[] = [];
  for (const name of Object.keys(absentByRecord)) {
    const kind = classifyName(name, patterns);
    if (kind === undefined) continue;
    if (existence(name, kind) === "observed") resurrected.push(name);
  }
  resurrected.sort();

  const findingSets = new Map<string, Set<string>>();
  const violationSets = new Map<string, Set<string>>();
  for (const claim of claims) {
    const answer = existence(claim.name, claim.kind);

    if (answer === "declaredOnly") {
      if (blockCarriesMarker(claim.block)) continue;
      const seen = violationSets.get(claim.name) ?? new Set<string>();
      seen.add(claim.path);
      violationSets.set(claim.name, seen);
      continue;
    }

    if (claim.name in historical || claim.name in absentByRecord) continue;
    if (answer !== "absent") continue;
    const seen = findingSets.get(claim.name) ?? new Set<string>();
    seen.add(claim.path);
    findingSets.set(claim.name, seen);
  }

  const sortInto = (sets: Map<string, Set<string>>): Map<string, string[]> => {
    const sorted = new Map<string, string[]>();
    for (const name of [...sets.keys()].sort()) {
      const paths = sets.get(name);
      if (paths === undefined) continue;
      sorted.set(name, [...paths].sort());
    }
    return sorted;
  };

  return {
    findings: sortInto(findingSets),
    violations: sortInto(violationSets),
    resurrected,
    docCount: sourceCount,
    claimCount: claims.length,
  };
}

/** What a rendered report line set needs beyond the verdict itself. */
export interface AuditReportMeta {
  /** Names the source of truth this run read — e.g. "dump 8916184747.dem.bz2". */
  sourceLabel: string;
  /** The resolved root this run scanned under — printed so a fixture run can never be mistaken for a repo run. */
  root: string;
}

/**
 * The printed lines, as an array of strings, so a test can assert a
 * message without spawning anything. Renders the ORIGINAL literals
 * unchanged: the summary line, "No doc names a field the dump does not
 * carry.", the "N name(s) not in the dump:" header, the per-name indented
 * doc list, and the closing paragraph about a stale dump versus a
 * nonexistent field. Since Task 3 it ALSO renders the availability-violation
 * section, under its own header — worded so its message is never mistaken
 * for the existence header's, exactly what a reader (and a test) needs to
 * tell the two failure modes apart.
 *
 * Does NOT render the resurrection message — that message prints (and the
 * process exits) before any document is even read, and stays inline in
 * `docsFieldAudit.ts` for that reason.
 */
export function formatAuditReport(
  result: AuditFieldClaimsResult,
  meta: AuditReportMeta,
): string[] {
  const lines: string[] = [
    `${result.docCount} docs, ${result.claimCount} replay-field claims, ` +
      `${meta.sourceLabel}, root ${meta.root}`,
  ];
  const hasViolations = result.violations.size > 0;
  const hasFindings = result.findings.size > 0;

  if (!hasViolations && !hasFindings) {
    lines.push("No doc names a field the dump does not carry.");
    return lines;
  }

  if (hasViolations) {
    lines.push(
      `\n${result.violations.size} declared-only name(s) cited as available:`,
    );
    for (const [name, paths] of result.violations) {
      lines.push(`  ${name}\n      ${paths.join(", ")}`);
    }
    lines.push(
      "\nThe pinned manta proto declares each of these names; no replay merged " +
        "into the accumulated inventory has ever carried one. A doc may NAME a " +
        `declared-only field or type, marked "${DECLARED_ONLY_MARKER}" in the ` +
        "same block or table row — it may not present it as available. Mark the " +
        "block, or correct the sentence if it genuinely claims the replay carries " +
        "the name.",
    );
  }

  if (hasFindings) {
    lines.push(`\n${result.findings.size} name(s) not in the dump:`);
    for (const [name, paths] of result.findings) {
      lines.push(`  ${name}\n      ${paths.join(", ")}`);
    }
    lines.push(
      "\nEither the inventory is stale (re-run `pnpm replay:reparse-local`), or " +
        "the doc names a field that does not exist. A field the game USED to " +
        "network goes in HISTORICAL with its reason — never silently.",
    );
  }

  return lines;
}
