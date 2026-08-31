import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { familiesOf } from "../corpus/entityFamilyCollapse";
import type { EntityInventory } from "../corpus/inventoryMerge";

/**
 * ```
 * pnpm replay:mint-undecidable -- \
 *   --referee "<name>" --rung <1|2|3> --number "<figure with denominators>" \
 *   --recorded-in "<anchor outside the descriptions artifact>" \
 *   --scope <namesOnly-unreachable | comma,separated,family,list> \
 *   --note "<the subjectNote>" [--dry-run]
 * ```
 *
 * The guarded batch `undecidable` minter (`docs/REPLAY-FIELD-BARS.md` §
 * "The batch-undecidable contract", pre-registered in `01.7-11` Task 1
 * BEFORE this file existed). D-07: writing `undecidable` must never be
 * cheaper than naming the referee attempted and the number it produced — the
 * cheapest way to close 929 names is to mark them all `undecidable` without
 * running anything, which is exactly what the six mandatory flags below make
 * impossible to do by accident.
 *
 * **All six flags are required** except `--dry-run`. `--referee`/`--rung`/
 * `--number`/`--recorded-in` become the four-field `evidence` object every
 * `undecidable` record must carry (`replayDescribe.ts`'s own validation,
 * `01.7-01`). `--scope` selects which families to close — either the named
 * live selector `namesOnly-unreachable` (every family in the wide 929-family
 * union whose members exist ONLY in `namesOnly` classes, computed fresh from
 * `docs/generated/replay-inventory-entities.json` — never a hardcoded list
 * that could go stale the moment the census widens again) or a literal
 * comma-separated family list (for a narrower or a test run). `--note`
 * becomes the `subjectNote` every minted record carries (`subject` is always
 * `neutral` — a family with no banked detail cannot be routed to a side of
 * the match).
 *
 * **`--recorded-in` may never point at the artifact this script writes.**
 * `docs/generated/replay-field-descriptions.json` is the thing being
 * audited, not a witness to it (`docs/REPLAY-FIELD-BARS.md` § The record
 * shapes) — pointing an anchor at itself would let a record cite nothing but
 * its own existence.
 *
 * **A family that already carries a `provenance` is SKIPPED, never
 * overwritten** — a batch mint can never silently erase an earlier plan's
 * measured verdict, including a per-family verdict this SAME phase already
 * authored individually (e.g. `01.7-11`'s own 212 hero-unit records, or
 * `01.1-03`/`01.1-04`'s ability/item-field verdicts that happen to share a
 * bare-leaf key with a `namesOnly`-only family — `docs/generated/
 * replay-field-descriptions.json` is keyed by bare leaf, CLAUDE.md's own
 * "0 dotted keys of 1057" — so a leaf collision between two DIFFERENT
 * classes' own readings of the same name resolves to whichever record
 * already exists).
 *
 * **Pure functions below are exported for `undecidableBatchMint.test.ts`.**
 * The CLI body is guarded behind `isMainModule` (the SAME pattern
 * `entityCensusWiden.ts`/`replayDriftCheck.ts`/`replayInventory.ts` already
 * use) so importing this module for its pure functions never runs the CLI
 * or calls `process.exit()`.
 */

export const DESCRIPTIONS_ARTIFACT_PATH =
  "docs/generated/replay-field-descriptions.json";

export interface MintFlags {
  referee?: string;
  rung?: string;
  number?: string;
  recordedIn?: string;
  scope?: string;
  note?: string;
  dryRun?: boolean;
}

const REQUIRED_FLAGS: ReadonlyArray<{
  key: keyof MintFlags;
  flag: string;
}> = [
  { key: "referee", flag: "--referee" },
  { key: "rung", flag: "--rung" },
  { key: "number", flag: "--number" },
  { key: "recordedIn", flag: "--recorded-in" },
  { key: "scope", flag: "--scope" },
  { key: "note", flag: "--note" },
];

export interface FlagValidation {
  ok: boolean;
  missingFlag?: string;
  rung?: 1 | 2 | 3;
}

/** Behavior bullet 1: missing any one of the required flags refuses and
 * names it. A blank/whitespace-only string counts as absent. */
export function validateFlags(flags: MintFlags): FlagValidation {
  for (const { key, flag } of REQUIRED_FLAGS) {
    const value = flags[key];
    if (
      value === undefined ||
      (typeof value === "string" && value.trim() === "")
    ) {
      return { ok: false, missingFlag: flag };
    }
  }
  const rungNum = Number(flags.rung);
  if (![1, 2, 3].includes(rungNum)) {
    return { ok: false, missingFlag: "--rung (must be 1, 2 or 3)" };
  }
  return { ok: true, rung: rungNum as 1 | 2 | 3 };
}

export interface RecordedInValidation {
  ok: boolean;
  reason?: string;
}

/** `--recorded-in` must name a path outside the artifact this script
 * writes, and that path must exist. `exists` is injected so this stays a
 * pure, testable function — the real CLI passes `existsSync`. */
export function validateRecordedIn(
  recordedIn: string,
  exists: (path: string) => boolean,
): RecordedInValidation {
  const filePart = (recordedIn.split("§")[0] ?? recordedIn)
    .trim()
    .replace(/\\/g, "/");
  if (
    filePart === DESCRIPTIONS_ARTIFACT_PATH ||
    filePart.endsWith(`/${DESCRIPTIONS_ARTIFACT_PATH}`)
  ) {
    return {
      ok: false,
      reason:
        `--recorded-in may not point at ${DESCRIPTIONS_ARTIFACT_PATH} itself ` +
        "— that artifact is the thing being audited, not a witness to it.",
    };
  }
  if (!exists(filePart)) {
    return {
      ok: false,
      reason: `--recorded-in names a file that does not exist: ${filePart}`,
    };
  }
  return { ok: true };
}

/** `docs/generated/replay-field-descriptions.json` is keyed by the BARE
 * LEAF, never a dotted family path (CLAUDE.md: "0 dotted of 1057") —
 * stripping the `.N` placeholder (a leaf-index array, where the placeholder
 * IS the raw last segment) before taking the last dot-segment recovers it
 * from both a container-index family and a leaf-index one, mirroring
 * `inventoryMeaningAudit.ts`'s own `terminalFamilySegment` (`01.7-10`). */
export function terminalLeaf(family: string): string {
  const stripped = family.endsWith(".N") ? family.slice(0, -2) : family;
  const segments = stripped.split(".");
  return segments.at(-1) ?? stripped;
}

export interface PlanResult {
  toMint: string[];
  skipped: string[];
}

/** Behavior bullet 2 (the plan) and bullet 3 (the skip) — a pure function of
 * the scope and a provenance lookup, computed BEFORE any write. Dedupes by
 * record key: two families sharing one bare-leaf key (a genuine, if rare,
 * cross-class collision) can only ever occupy one record, so only the FIRST
 * is planned — never counted twice, never silently dropped. */
export function planMint(
  scopeFamilies: readonly string[],
  hasProvenance: (leaf: string) => boolean,
): PlanResult {
  const toMint: string[] = [];
  const skipped: string[] = [];
  const seenLeaves = new Set<string>();
  for (const family of scopeFamilies) {
    const leaf = terminalLeaf(family);
    if (seenLeaves.has(leaf)) continue;
    seenLeaves.add(leaf);
    if (hasProvenance(leaf)) skipped.push(family);
    else toMint.push(family);
  }
  return { toMint, skipped };
}

export interface MintedRecordFields {
  family: string;
  provenance: "undecidable";
  evidence: {
    refereeAttempted: string;
    rung: 1 | 2 | 3;
    number: string;
    recordedIn: string;
  };
  routes: [];
  tier: null;
  subject: "neutral";
  subjectNote: string;
  description: string;
}

export interface BuildRecordOptions {
  referee: string;
  rung: 1 | 2 | 3;
  number: string;
  recordedIn: string;
  note: string;
}

/** The four-field `evidence` object, `routes: []`, `subject: "neutral"` — a
 * family with no banked detail cannot be routed to a side of the match, per
 * the batch-undecidable contract. */
export function buildRecord(
  family: string,
  opts: BuildRecordOptions,
): MintedRecordFields {
  return {
    family,
    provenance: "undecidable",
    evidence: {
      refereeAttempted: opts.referee,
      rung: opts.rung,
      number: opts.number,
      recordedIn: opts.recordedIn,
    },
    routes: [],
    tier: null,
    subject: "neutral",
    subjectNote: opts.note,
    description:
      `MASS-CLOSE, UNDECIDABLE: this family has no per-property detail ` +
      `banked by the entities census (still a \`namesOnly\` class). ` +
      `${opts.referee}'s own measured stopping point (${opts.number}) is ` +
      `this family's number — never a fresh, per-family measurement.`,
  };
}

/** Every family in the wide 929-family union whose members exist ONLY in
 * `namesOnly` classes — the SAME computation `familyCensus.ts` already
 * prints a COUNT for, exposed here as the actual family LIST so a batch
 * mint can act on it. Computed LIVE from the artifact every run, never a
 * hardcoded list that could go stale the next time the census widens. */
export function resolveNamesOnlyUnreachableFamilies(
  inventory: EntityInventory,
): string[] {
  const classNames = Object.keys(inventory.classes);
  const fullNames = classNames.filter(
    (name) => inventory.classes[name]?.signatureScope === "full",
  );

  function unionOf(names: readonly string[]): string[] {
    const union = new Set<string>();
    for (const className of names) {
      for (const property of inventory.classes[className]?.propertyNames ??
        []) {
        union.add(property);
      }
    }
    return [...union];
  }

  const fullUnionSet = new Set(unionOf(fullNames));
  const allUnion = unionOf(classNames);
  const allFamilies = familiesOf(allUnion);

  const result: string[] = [];
  for (const [family, members] of allFamilies.entries()) {
    if (!members.some((member) => fullUnionSet.has(member))) {
      result.push(family);
    }
  }
  return result.sort();
}

/** `--scope` accepts: the named live selector `namesOnly-unreachable`; a
 * literal comma-separated family list (whitespace trimmed, empty entries
 * dropped — a trailing comma is harmless); or `@<path>`, a newline-separated
 * family list read from a file (blank lines dropped) — for a scope too long
 * to survive a single shell argument (Windows' ~8191-char command-line
 * ceiling). `readFile` is injected so this stays pure and testable; the real
 * CLI passes `readFileSync(path, "utf8")`. */
export function resolveScope(
  scope: string,
  inventory: EntityInventory | undefined,
  readFile?: (path: string) => string,
): string[] {
  if (scope === "namesOnly-unreachable") {
    if (inventory === undefined) {
      throw new Error(
        "the namesOnly-unreachable scope requires the entities inventory artifact " +
          "(docs/generated/replay-inventory-entities.json) — none was supplied.",
      );
    }
    return resolveNamesOnlyUnreachableFamilies(inventory);
  }
  if (scope.startsWith("@")) {
    if (readFile === undefined) {
      throw new Error(
        `--scope ${scope} names a file, but no file reader was supplied.`,
      );
    }
    const contents = readFile(scope.slice(1));
    return contents
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }
  return scope
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

// ------------------------------------------------------------------ CLI

interface DescriptionsArtifact {
  fields: Record<string, { provenance?: string } & Record<string, unknown>>;
  [key: string]: unknown;
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      referee: { type: "string" },
      rung: { type: "string" },
      number: { type: "string" },
      "recorded-in": { type: "string" },
      scope: { type: "string" },
      note: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      root: { type: "string" },
    },
  });

  const flags: MintFlags = {
    referee: values.referee,
    rung: values.rung,
    number: values.number,
    recordedIn: values["recorded-in"],
    scope: values.scope,
    note: values.note,
    dryRun: values["dry-run"] === true,
  };

  const validation = validateFlags(flags);
  if (!validation.ok) {
    console.error(
      `missing or invalid required flag: ${validation.missingFlag} — writing nothing.`,
    );
    return 1;
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const repoRoot =
    values.root !== undefined
      ? resolve(values.root)
      : join(here, "../../../..");

  const recordedInCheck = validateRecordedIn(flags.recordedIn!, (path) =>
    existsSync(join(repoRoot, path)),
  );
  if (!recordedInCheck.ok) {
    console.error(`${recordedInCheck.reason} — writing nothing.`);
    return 1;
  }

  const descPath = join(repoRoot, DESCRIPTIONS_ARTIFACT_PATH);
  if (!existsSync(descPath)) {
    console.error(
      `${descPath} is missing — run \`pnpm replay:describe\` first. Writing nothing.`,
    );
    return 1;
  }
  const desc = JSON.parse(
    readFileSync(descPath, "utf8"),
  ) as DescriptionsArtifact;

  let inventory: EntityInventory | undefined;
  const entitiesPath = join(
    repoRoot,
    "docs/generated/replay-inventory-entities.json",
  );
  if (existsSync(entitiesPath)) {
    inventory = JSON.parse(
      readFileSync(entitiesPath, "utf8"),
    ) as EntityInventory;
  }

  let scopeFamilies: string[];
  try {
    scopeFamilies = resolveScope(flags.scope!, inventory, (path) =>
      readFileSync(resolve(repoRoot, path), "utf8"),
    );
  } catch (error) {
    console.error(`--scope could not be resolved: ${(error as Error).message}`);
    return 1;
  }

  const plan = planMint(scopeFamilies, (leaf) =>
    Boolean(desc.fields[leaf]?.provenance),
  );

  console.log(
    `Will write ${plan.toMint.length} undecidable record(s); skipping ` +
      `${plan.skipped.length} family(ies) that already carry a provenance.`,
  );
  if (plan.skipped.length > 0) {
    console.log(`Skipped (already provenanced): ${plan.skipped.join(", ")}`);
  }

  if (flags.dryRun) {
    console.log("--dry-run: writing nothing.");
    return 0;
  }

  for (const family of plan.toMint) {
    const leaf = terminalLeaf(family);
    const record = buildRecord(family, {
      referee: flags.referee!,
      rung: validation.rung!,
      number: flags.number!,
      recordedIn: flags.recordedIn!,
      note: flags.note!,
    });
    desc.fields[leaf] = { ...(desc.fields[leaf] ?? {}), ...record };
  }

  writeFileSync(descPath, JSON.stringify(desc, null, 2) + "\n");
  console.log(`wrote ${plan.toMint.length} record(s).`);
  return 0;
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  const code = await main();
  process.exit(code);
}
