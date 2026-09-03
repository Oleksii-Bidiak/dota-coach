/**
 * D-03's partition check (`01.7-07` Task 3 Part E) — the only check in the
 * phase that answers "was every weak-class name re-refereed?", because the
 * meaning-audit gate cannot: it asks whether a name has a meaning, and all
 * 51 weak-class names carried one before this phase started (their
 * `evidence` cited a contract.json `$comment` or a doc comment — weak
 * evidence, never a measurement). A name that fell between two plans' family
 * definitions would be silently never re-refereed and would still pass
 * `pnpm docs:meaning-audit`.
 *
 * The denominator is READ from the roster `01.7-01` froze in
 * `docs/REPLAY-FIELD-BARS.md` § "Weak-class roster (frozen)" — never
 * re-derived from `evidence` strings this phase has spent three plans
 * REWRITING. A check that re-derives the class now would see a set that has
 * already shrunk by construction and would pass trivially — the
 * self-invalidating shape this phase has produced six instances of.
 *
 * This file may use `node:child_process`/`node:fs` — it is a test, not a
 * `corpus` runtime module. Named `weakClassPartition.test.ts` (not
 * `replay*`) so `replayAcquisitionBoundary.test.ts`'s directory self-check
 * does not need a `FORBIDDEN_IN_ROUTES` entry it does not need.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "../../../..");
const BARS_PATH = join(REPO_ROOT, "docs/archive/registries/REPLAY-FIELD-BARS.md");
const VERDICTS_PATH = join(REPO_ROOT, "docs/archive/registries/DATA-VERDICTS.md");
const DESCRIPTIONS_PATH = join(
  REPO_ROOT,
  "docs/generated/replay-field-descriptions.json",
);

const WEAK_CLASS_HEADING = "## Weak-class roster (frozen)";

interface DescriptionEntry {
  provenance?: string;
  evidence?: unknown;
  family?: string;
}
interface DescribedFields {
  fields: Record<string, DescriptionEntry>;
}

/**
 * Slices `text` to the section under `heading` (up to the next `## `
 * heading, or EOF) — the SAME technique `inventoryMeaningAudit.ts`'s own
 * `parseCoverageLedger` uses, never by fence position: this one file
 * legitimately carries THREE fenced `json` blocks under three different
 * headings.
 */
function sectionUnder(text: string, heading: string): string {
  const headingPattern = new RegExp(
    `^${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
    "m",
  );
  const headingMatch = headingPattern.exec(text);
  if (headingMatch === null) {
    throw new Error(`no "${heading}" heading found`);
  }
  const rest = text.slice(headingMatch.index + headingMatch[0].length);
  const nextHeadingMatch = /^## /m.exec(rest);
  return nextHeadingMatch === null
    ? rest
    : rest.slice(0, nextHeadingMatch.index);
}

function jsonFenceIn(section: string): unknown {
  const fenceMatch = /```json([\s\S]+?)```/.exec(section);
  if (fenceMatch === null || fenceMatch[1] === undefined) {
    throw new Error("no fenced json block in section");
  }
  return JSON.parse(fenceMatch[1]);
}

interface WeakClassRoster {
  frozenBy: string;
  count: number;
  names: string[];
  assignedTo: Record<string, Record<string, string[]>>;
}

function currentBarsText(): string {
  return readFileSync(BARS_PATH, "utf8");
}

function rosterFromText(text: string): WeakClassRoster {
  const section = sectionUnder(text, WEAK_CLASS_HEADING);
  const parsed = jsonFenceIn(section) as { weakClassRoster: WeakClassRoster };
  return parsed.weakClassRoster;
}

/** The commit that ADDED `docs/REPLAY-FIELD-BARS.md` — the LAST line of
 * `git log --diff-filter=A`, i.e. the OLDEST such commit (there should be
 * exactly one; if the file was ever deleted and re-added, the oldest add is
 * still the correct freeze point). */
function addingCommitHash(): string {
  const output = execFileSync(
    "git",
    [
      "log",
      "--diff-filter=A",
      "--format=%H",
      "--",
      "docs/REPLAY-FIELD-BARS.md",
    ],
    { cwd: REPO_ROOT, encoding: "utf8" },
  );
  const lines = output
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const last = lines.at(-1);
  if (last === undefined) {
    throw new Error(
      "git log --diff-filter=A found no commit adding docs/REPLAY-FIELD-BARS.md",
    );
  }
  return last;
}

function fileAtCommit(hash: string, path: string): string {
  return execFileSync("git", ["show", `${hash}:${path}`], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
}

// -------------------------------------------------------------- assertion 1

describe("D-03 partition — the roster's denominator is unmoved", () => {
  it("the frozen roster section is byte-identical (modulo trailing whitespace from unrelated later sections) to the version in the commit that ADDED docs/REPLAY-FIELD-BARS.md", () => {
    const hash = addingCommitHash();
    const addedText = fileAtCommit(hash, "docs/REPLAY-FIELD-BARS.md");
    const addedSection = sectionUnder(addedText, WEAK_CLASS_HEADING).trimEnd();
    const currentSection = sectionUnder(
      currentBarsText(),
      WEAK_CLASS_HEADING,
    ).trimEnd();
    // trimEnd() only strips trailing whitespace introduced by a LATER,
    // unrelated section being appended after this one in the SAME file
    // (e.g. "## The entity census widening (D-23)", added by `01.7-04`,
    // after the roster's own commit) — it does not hide a content edit
    // inside the roster block itself, which this assertion still catches.
    expect(currentSection).toBe(addedSection);
  });
});

// -------------------------------------------------------------- assertion 2

describe("D-03 partition — the roster is 51", () => {
  it("count === 51, names.length === 51, no duplicates", () => {
    const roster = rosterFromText(currentBarsText());
    expect(roster.count).toBe(51);
    expect(roster.names.length).toBe(51);
    expect(new Set(roster.names).size).toBe(51);
  });
});

// -------------------------------------------------------------- assertion 3

describe("D-03 partition — the partition is a permutation", () => {
  it("every roster name appears exactly once across assignedTo, split 8/13/30 across 01.7-01/01.7-05/01.7-06", () => {
    const roster = rosterFromText(currentBarsText());
    const rosterNames = new Set(roster.names);

    const seen = new Map<string, string[]>(); // name -> [plan, family] pairs it appeared under
    const perPlanTotals: Record<string, number> = {};
    for (const [plan, families] of Object.entries(roster.assignedTo)) {
      let planTotal = 0;
      for (const [family, names] of Object.entries(families)) {
        planTotal += names.length;
        for (const name of names) {
          const occurrences = seen.get(name) ?? [];
          occurrences.push(`${plan}/${family}`);
          seen.set(name, occurrences);
        }
      }
      perPlanTotals[plan] = planTotal;
    }

    const duplicated = [...seen.entries()].filter(([, occ]) => occ.length > 1);
    expect(
      duplicated,
      `name(s) assigned more than once: ${duplicated.map(([n, occ]) => `${n} (${occ.join(", ")})`).join("; ")}`,
    ).toEqual([]);

    const unassigned = roster.names.filter((n) => !seen.has(n));
    expect(
      unassigned,
      `roster name(s) never assigned: ${unassigned.join(", ")}`,
    ).toEqual([]);

    const extraneous = [...seen.keys()].filter((n) => !rosterNames.has(n));
    expect(
      extraneous,
      `assignedTo name(s) not in the frozen roster: ${extraneous.join(", ")}`,
    ).toEqual([]);

    expect(perPlanTotals["01.7-01"]).toBe(8);
    expect(perPlanTotals["01.7-05"]).toBe(13);
    expect(perPlanTotals["01.7-06"]).toBe(30);
  });
});

// -------------------------------------------------------------- assertion 4

describe("D-03 partition — each name landed in its assigned family", () => {
  it("the descriptions artifact's entry exists for all 51, and its family equals the assignedTo family key", () => {
    const roster = rosterFromText(currentBarsText());
    const descriptions = JSON.parse(
      readFileSync(DESCRIPTIONS_PATH, "utf8"),
    ) as DescribedFields;

    const mismatches: string[] = [];
    for (const [plan, families] of Object.entries(roster.assignedTo)) {
      for (const [family, names] of Object.entries(families)) {
        for (const name of names) {
          const entry = descriptions.fields[name];
          if (entry === undefined) {
            mismatches.push(
              `${name} (owed by ${plan}): no entry in descriptions artifact`,
            );
            continue;
          }
          if (entry.family !== family) {
            mismatches.push(
              `${name} (owed by ${plan}): family "${entry.family}" !== assigned family "${family}"`,
            );
          }
        }
      }
    }
    expect(mismatches).toEqual([]);
  });
});

// -------------------------------------------------------------- assertion 5

/**
 * Parses `docs/DATA-VERDICTS.md` for markdown table DATA rows (never the
 * header, never the `| --- |` separator) and collects every backticked
 * identifier in the FIRST cell — the field/family names the file has
 * actually put to a measurement.
 */
function verdictRowNames(text: string): Set<string> {
  const lines = text.split("\n");
  const names = new Set<string>();
  const separatorPattern = /^\|[\s:-]+\|\s*$/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined || !line.startsWith("|")) continue;
    if (separatorPattern.test(line)) continue; // the `| --- |` row itself
    const nextLine = lines[i + 1];
    if (nextLine !== undefined && separatorPattern.test(nextLine)) continue; // a header row
    const firstCellMatch = /^\|([^|]*)\|/.exec(line);
    if (firstCellMatch === null || firstCellMatch[1] === undefined) continue;
    for (const m of firstCellMatch[1].matchAll(/`([^`]+)`/g)) {
      if (m[1] !== undefined) names.add(m[1]);
    }
  }
  return names;
}

/** Every `##`/`###` heading TEXT in `docs/REPLAY-FIELD-BARS.md`, line-anchored. */
function barsHeadingTexts(text: string): string[] {
  const headings: string[] = [];
  const re = /^(#{2,3})\s+(.+)$/gm;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match[2] !== undefined) headings.push(match[2].trim());
  }
  return headings;
}

function evidenceAsText(evidence: unknown): string {
  return typeof evidence === "string" ? evidence : JSON.stringify(evidence);
}

/**
 * `type` is the ONE sanctioned exception (`01.7-06` Task 3's own criterion):
 * it may rest on `apps/api/src/corpus/damageTypeTable.ts` INSTEAD of a
 * DATA-VERDICTS row, satisfied when evidence mentions `damageTypeTable`,
 * that file exists on disk, AND `verdictRows` contains `damageType` (the
 * deductive-authority rows that table rests on). `type` may of course also
 * pass the ordinary Branch A path via its `miscellaneous` family row.
 */
const TYPE_EXCEPTION_NAME = "type";

function branchAResolves(
  name: string,
  entry: DescriptionEntry,
  verdictRows: Set<string>,
): boolean {
  const text = evidenceAsText(entry.evidence);
  const ordinaryOk =
    text.includes("DATA-VERDICTS") &&
    (verdictRows.has(name) ||
      (entry.family !== undefined && verdictRows.has(entry.family)));
  if (name === TYPE_EXCEPTION_NAME) {
    const damageTypeTablePath = join(
      REPO_ROOT,
      "apps/api/src/corpus/damageTypeTable.ts",
    );
    const exceptionOk =
      text.includes("damageTypeTable") &&
      existsSync(damageTypeTablePath) &&
      verdictRows.has("damageType");
    return ordinaryOk || exceptionOk;
  }
  return ordinaryOk;
}

function branchBResolves(
  name: string,
  entry: DescriptionEntry,
  verdictRows: Set<string>,
  barsHeadingsLower: string[],
): { resolved: boolean; reason: string } {
  const evidence = entry.evidence as
    | {
        refereeAttempted?: string;
        rung?: unknown;
        number?: string;
        recordedIn?: string;
      }
    | undefined;
  if (
    evidence === undefined ||
    !evidence.refereeAttempted ||
    evidence.rung === undefined ||
    evidence.rung === null ||
    !evidence.number ||
    !evidence.recordedIn
  ) {
    return {
      resolved: false,
      reason: "one or more of the four evidence fields is empty",
    };
  }
  const recordedIn = evidence.recordedIn;
  // A DATA-VERDICTS.md anchor resolves only when a real table DATA row's
  // FIRST cell names THIS field or its family — mentioning the file's name
  // alone is exactly the citation-nobody-checked shape this assertion
  // exists to reject.
  if (
    recordedIn.includes("DATA-VERDICTS") &&
    (verdictRows.has(name) ||
      (entry.family !== undefined && verdictRows.has(entry.family)))
  ) {
    return { resolved: true, reason: "" };
  }
  const sectionSign = recordedIn.lastIndexOf("§");
  if (sectionSign !== -1) {
    const headingText = recordedIn
      .slice(sectionSign + 1)
      .trim()
      .toLowerCase();
    if (barsHeadingsLower.includes(headingText)) {
      return { resolved: true, reason: "" };
    }
  }
  return {
    resolved: false,
    reason: `recordedIn "${recordedIn}" resolves to neither a DATA-VERDICTS.md row nor a REPLAY-FIELD-BARS.md heading`,
  };
}

describe("D-03 partition — each name was RE-REFEREED, with a RESOLVED citation", () => {
  it("prints 51/51 and fails on any unresolved evidence anchor, naming the field and its plan", () => {
    const barsText = currentBarsText();
    const verdictsText = readFileSync(VERDICTS_PATH, "utf8");
    const descriptions = JSON.parse(
      readFileSync(DESCRIPTIONS_PATH, "utf8"),
    ) as DescribedFields;
    const roster = rosterFromText(barsText);

    const verdictRows = verdictRowNames(verdictsText);
    const barsHeadingsLower = barsHeadingTexts(barsText).map((h) =>
      h.toLowerCase(),
    );

    const owedByPlan = new Map<string, string>();
    for (const [plan, families] of Object.entries(roster.assignedTo)) {
      for (const names of Object.values(families)) {
        for (const name of names) owedByPlan.set(name, plan);
      }
    }

    let resolvedCount = 0;
    const failures: string[] = [];
    for (const name of roster.names) {
      const entry = descriptions.fields[name];
      const plan = owedByPlan.get(name) ?? "?";
      if (entry === undefined) {
        failures.push(`${name} (${plan}): no entry in descriptions artifact`);
        continue;
      }
      if (
        entry.provenance === "measured" ||
        entry.provenance === "datafeed" ||
        entry.provenance === "proto"
      ) {
        if (branchAResolves(name, entry, verdictRows)) {
          resolvedCount += 1;
        } else {
          failures.push(
            `${name} (${plan}): provenance "${entry.provenance}" but evidence does not resolve to a DATA-VERDICTS.md row naming it or its family "${entry.family}"`,
          );
        }
      } else if (entry.provenance === "undecidable") {
        const { resolved, reason } = branchBResolves(
          name,
          entry,
          verdictRows,
          barsHeadingsLower,
        );
        if (resolved) {
          resolvedCount += 1;
        } else {
          failures.push(
            `${name} (${plan}): undecidable but unresolved — ${reason}`,
          );
        }
      } else {
        failures.push(
          `${name} (${plan}): provenance "${entry.provenance}" is neither a re-refereed tag nor undecidable`,
        );
      }
    }

    console.log(
      `D-03 partition re-referee check: ${resolvedCount}/${roster.names.length}`,
    );
    if (failures.length > 0) {
      console.log("Offending names, grouped by the plan that owed them:");
      for (const failure of failures) console.log(`  ${failure}`);
    }
    expect(failures).toEqual([]);
    expect(resolvedCount).toBe(51);
  });
});
