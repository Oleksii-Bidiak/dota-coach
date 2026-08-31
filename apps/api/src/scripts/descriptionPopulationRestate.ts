import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * ```
 * pnpm replay:restate-populations
 * ```
 *
 * D-04 (`01.7-RESEARCH.md`): every description whose text embeds a
 * POPULATION figure gets re-read against the CURRENT inventory rather than
 * left citing the corpus size it was minted against. This tool finds every
 * combat-log description carrying a stale figure and PRINTS a table — it
 * WRITES NOTHING. A generator that could rewrite a description could
 * rewrite it wrongly at scale (the exact discipline `replayDescribe.ts`'s
 * own docstring already establishes for its own authored keys). The
 * restatement itself happens BY HAND, from this tool's output, in the same
 * commit as this tool's own introduction.
 *
 * **Declared-but-never-observed fields are excluded from this scan.** Every
 * one of the 14 combat-log fields the inventory marks `observed: null`
 * carries a boilerplate "0 of N replays" sentence that WOULD match the
 * patterns below — but `01.7-07` Task 3 Part C fully REGENERATES all 14 as
 * declared-only records via a script (never hand-restated text), so
 * flagging them here would be reporting on text about to be discarded
 * wholesale. Excluding them here is not a gap: Part C's own generator reads
 * the SAME `observed: null` fact from the SAME inventory file, never a
 * hardcoded figure.
 *
 * Three patterns, exactly as `01.7-07`'s own plan text states:
 *  (a) a `N/M replays` or `N of M replays` fraction;
 *  (b) a bare `setOn` count;
 *  (c) the literal population number adjacent to the word "replay" with no
 *      fraction form (e.g. "the 16-replay corpus").
 *
 * 0 vendor calls. Reads `docs/generated/replay-field-descriptions.json` and
 * `docs/generated/replay-inventory-combatlog.json` only.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "../../../..");

interface CombatLogFieldRow {
  declared: boolean;
  observed: {
    byBuild: { build: number; replays: number; setOn: number }[];
  } | null;
}
interface CombatLogInventory {
  fields: Record<string, CombatLogFieldRow>;
  observed: { replays: string[] };
}

interface DescriptionEntry {
  layer: "combatLog" | "entities";
  description?: string;
  evidence?: unknown;
}
interface DescribedFields {
  fields: Record<string, DescriptionEntry>;
}

const descriptionsPath = join(
  REPO_ROOT,
  "docs/generated/replay-field-descriptions.json",
);
const inventoryPath = join(
  REPO_ROOT,
  "docs/generated/replay-inventory-combatlog.json",
);

const descriptions = JSON.parse(
  readFileSync(descriptionsPath, "utf8"),
) as DescribedFields;
const inventory = JSON.parse(
  readFileSync(inventoryPath, "utf8"),
) as CombatLogInventory;

const currentPopulation = inventory.observed.replays.length;

// The three literal patterns this tool exists to catch — see the module
// doc comment above for why each one matters.
const FRACTION_PATTERN = /(\d[\d,]*)\s*(?:\/|of)\s*(\d[\d,]*)\s*replays?/i;
const SETON_PATTERN = /(\d[\d,]*)\s*`?setOn`?/i;
// Deliberately the LITERAL number 16, not any digit sequence: 16 is the
// historical population every combat-log description in this artifact was
// ORIGINALLY minted against (SPEC-0090 Plan 16), so "the 16-replay corpus"
// is a stale reference to THIS artifact's own population axis. A different
// number near "replay" (e.g. "319 replays carrying this field" on
// `unit_status_label`, the DB-corpus size a PROBE ran against at measurement
// time) is a different population axis entirely — restating it against the
// inventory's `observed.replays.length` would compare two different counts
// as if they were the same thing, which is worse than not restating at all.
const LITERAL_16_NEAR_REPLAY = /\b16[\s-]+replays?\b|\breplays?[\s-]+\b16\b/i;

function evidenceText(evidence: unknown): string {
  if (typeof evidence === "string") return evidence;
  if (evidence === undefined) return "";
  return JSON.stringify(evidence);
}

function parseCount(text: string): number {
  return Number.parseInt(text.replace(/,/g, ""), 10);
}

interface Row {
  field: string;
  writtenText: string;
  todayText: string;
  delta: string;
  classificationChange: string;
}

function bucketFor(share: number): "RARE" | "MODERATE" | "COMMON-ADJACENT" {
  if (share < 0.1) return "RARE";
  if (share < 0.25) return "MODERATE";
  return "COMMON-ADJACENT";
}

const rows: Row[] = [];

for (const [name, entry] of Object.entries(descriptions.fields)) {
  if (entry.layer !== "combatLog") continue;
  const invField = inventory.fields[name];
  if (invField === undefined) continue;
  // Declared-but-never-observed — Task 3 Part C regenerates these wholesale;
  // flagging their boilerplate text here would report on text about to be
  // discarded.
  if (invField.observed === null) continue;

  const text = `${entry.description ?? ""} ${evidenceText(entry.evidence)}`;

  const fractionMatch = FRACTION_PATTERN.exec(text);
  const setOnMatch = SETON_PATTERN.exec(text);
  const literalMatch =
    fractionMatch === null ? LITERAL_16_NEAR_REPLAY.exec(text) : null;

  if (fractionMatch === null && setOnMatch === null && literalMatch === null) {
    continue;
  }

  const byBuild = invField.observed.byBuild;
  const todaySetOn = byBuild.reduce((sum, b) => sum + b.setOn, 0);
  const todayReplays = byBuild.reduce((sum, b) => sum + b.replays, 0);

  const writtenParts: string[] = [];
  const deltaParts: string[] = [];
  let classificationChange = "n/a";
  // A row is only FLAGGED when at least one signal actually DIFFERS from
  // today's figure — a restated description that now correctly states
  // today's own numbers (e.g. "36/143 replays" when the population IS 143)
  // must not re-trigger a flag on every future run, or "re-run to confirm
  // zero rows remain flagged" could never be satisfied.
  let stale = false;

  if (fractionMatch !== undefined && fractionMatch !== null) {
    const writtenNumerator = parseCount(fractionMatch[1] ?? "0");
    const writtenDenominator = parseCount(fractionMatch[2] ?? "0");
    writtenParts.push(`${fractionMatch[0]}`);
    if (
      writtenDenominator !== currentPopulation ||
      writtenNumerator !== todayReplays
    ) {
      stale = true;
    }
    if (writtenDenominator > 0) {
      const shareWritten = writtenNumerator / writtenDenominator;
      const shareToday = todayReplays / currentPopulation;
      const bucketWritten = bucketFor(shareWritten);
      const bucketToday = bucketFor(shareToday);
      classificationChange =
        bucketWritten === bucketToday
          ? "no"
          : `yes (${bucketWritten} -> ${bucketToday})`;
    }
  } else if (literalMatch !== undefined && literalMatch !== null) {
    writtenParts.push(literalMatch[0]);
    if (currentPopulation !== 16) stale = true;
  }

  if (setOnMatch !== undefined && setOnMatch !== null) {
    const writtenSetOn = parseCount(setOnMatch[1] ?? "0");
    writtenParts.push(setOnMatch[0].trim());
    if (writtenSetOn !== todaySetOn) stale = true;
    if (writtenSetOn > 0) {
      deltaParts.push(`${(todaySetOn / writtenSetOn).toFixed(1)}x setOn`);
    }
  }

  if (!stale) continue;

  rows.push({
    field: name,
    writtenText: writtenParts.join(" | ") || "(matched, no capture)",
    todayText: `${todaySetOn.toLocaleString("en-US")} setOn, ${todayReplays}/${currentPopulation} replays`,
    delta: deltaParts.length > 0 ? deltaParts.join(", ") : "n/a",
    classificationChange,
  });
}

console.log(
  `# Population restatement — ${currentPopulation} replays in the current inventory\n` +
    "0 vendor calls. Reads only, writes nothing — restate BY HAND from this " +
    "output, then re-run to confirm zero rows remain flagged.\n",
);
console.log(
  "Declared-but-never-observed fields are excluded — 01.7-07 Task 3 Part C " +
    "regenerates them wholesale, so their boilerplate text is not restated " +
    "here.\n",
);

if (rows.length === 0) {
  console.log(
    "No flagged rows — every combat-log description's embedded " +
      "population figure matches the current inventory.",
  );
} else {
  console.log(
    "| field | figure as written | figure today | delta | classification change? |",
  );
  console.log("| --- | --- | --- | --- | --- |");
  for (const row of rows) {
    console.log(
      `| \`${row.field}\` | ${row.writtenText} | ${row.todayText} | ${row.delta} | ${row.classificationChange} |`,
    );
  }
}

process.exit(0);
