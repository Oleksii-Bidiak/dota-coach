import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { sql } from "drizzle-orm";

import {
  bracketPairKey,
  bracketPairLabel,
  GOLD_LOST_WINDOW_SECONDS,
  GOLD_LOST_WINDOW_SWEEP,
  goldLostBy,
  pairGoldLostSteps,
  type DerivedGoldLostStep,
  type DerivedHeroDeath,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createPostgresDerivedReplayReader } from "../corpus/derivedReplayReader";
import {
  readDerivedGoldLostSteps,
  readDerivedHeroDeaths,
} from "../corpus/readDerivedPlayback";
import { corpusLabels } from "../db/schema";
import { createDb } from "../db";
import { rawResidueColumn } from "../db/derivedPayload";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:gold-lost     # 0 vendor calls, writes nothing
 * ```
 *
 * SPEC-0067 §B — does `m_iGoldLostToDeath` measure what its name says, and if
 * it does, is what a death COST separable from when it happened?
 *
 * **§B.1 runs today and §B.2 probably cannot** (founder decision, 2026-08-13:
 * ship §A + §B.1 now, the extraction is the perishable half). The reachable
 * population is exactly the `.dem` files still on disk, because this is ENTITY
 * state and no banked combat-log stream can recover it — and `replay:acquire`
 * deletes each replay after parsing it, while `replay:reparse-local` does not.
 *
 * **Why this validates rather than trusts, in one measured sentence:**
 * `m_iTPScrollsPurchased` reads 0 for all ten players on a match whose combat
 * log records 16 scroll purchases by 8 heroes. A counter that agrees with its
 * name is not a measurement. If this one increments on something other than
 * deaths, the pairing rate is where we find out — and that finding is a valid
 * outcome of this spec, not a failure of it.
 *
 * **0 vendor calls, structurally**: no vendor client is constructed in this
 * file. It reads `match_replay_derived`, the `matches` jsonb cache and
 * `corpus_labels`, and writes nothing.
 */

// --- §A.1 and §B, pre-registered before any data existed ---------------------

/**
 * The pairing bar. ≥99% passes; below 95% the extraction is recorded
 * UNVALIDATED, §B does not run and the spec closes on that number; between the
 * two the number is the deliverable and the founder decides (SPEC-0056 is the
 * precedent — 98.00% against a 99% bar, and the founder chose not to name the
 * enum rather than lower the bar).
 */
const PAIRING_BAR = 0.99;
const PAIRING_FLOOR = 0.95;

/**
 * Fixed HERE, before the run, so the data cannot pick the flattering width.
 * Buckets are `[0,300) [300,600) … [2400,∞)` in match-clock seconds.
 */
const BUCKET_SECONDS = 300;
const LAST_BUCKET_START = 2400;

/**
 * §B.2's reference minimum, the `DUEL_MIN_SAMPLE` rule applied to this table: a
 * (bracket × bucket) cell below it is ABSENT, never present with zeros. Absent
 * says «we cannot answer this», which is true; zeros would be a fabricated
 * comparison (SPEC-0040, ADR-0017).
 */
const CELL_MIN_DEATHS = 100;

/** «Expensive» is ≥1.5× the same-minute bracket median. The others are the
 * sensitivity column; 1.5 is the value that votes, fixed before the run. */
const EXPENSIVE_MULTIPLE_SWEEP = [1.25, 1.5, 2.0] as const;
const EXPENSIVE_MULTIPLE = 1.5;

/** Kill rule (i): fewer than this many covered reports per 100 carrying at
 * least one death above the bar ⇒ the quantity only says «you died late». */
const KILL_RULE_I_PER_100 = 3;

// --- formatting --------------------------------------------------------------

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((100 * part) / whole).toFixed(1)}%`;
const fixed = (value: number, places = 3): string =>
  Number.isFinite(value) ? value.toFixed(places) : "—";

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return Number.NaN;
  const index = Math.min(sorted.length - 1, Math.floor(p * sorted.length));
  return sorted[index]!;
}

function bucketOf(clockSeconds: number): number {
  if (clockSeconds < 0) return -1;
  const start = Math.floor(clockSeconds / BUCKET_SECONDS) * BUCKET_SECONDS;
  return Math.min(start, LAST_BUCKET_START);
}

function bucketLabel(start: number): string {
  if (start < 0) return "pre-horn";
  const from = start / 60;
  return start === LAST_BUCKET_START ? `${from}+` : `${from}–${from + 5}`;
}

// --- bootstrap ---------------------------------------------------------------

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}

const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);
const replays = createPostgresDerivedReplayReader(db);

const labelRows = await db
  .select({ matchId: corpusLabels.matchId, cohort: corpusLabels.cohort })
  .from(corpusLabels);
const cohortsOf = new Map<number, string[]>();
for (const row of labelRows) {
  const list = cohortsOf.get(row.matchId) ?? [];
  list.push(row.cohort);
  cohortsOf.set(row.matchId, list);
}

console.log("# SPEC-0067 §B — died with a full pocket\n");
console.log("0 vendor calls; nothing written.\n");

// =============================================================================
// §A.2 — the population, printed BEFORE any percentage
// =============================================================================

// `data/replays` is gitignored, so Glob shows it empty and only a real read
// answers (spec §A.2). The on-disk count is the headline because it is the
// ceiling on everything below: this stream cannot be recovered from any banked
// combat-log row, and `replay:acquire` deletes the `.dem` after parsing it.
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
let onDisk: string[] = [];
try {
  onDisk = readdirSync(join(repoRoot, "data/replays")).filter(
    (name) => name.endsWith(".dem") || name.endsWith(".dem.bz2"),
  );
} catch {
  onDisk = [];
}

const goldLostRawColumn = rawResidueColumn();
const bankedRows = await db.execute<{ match_id: string }>(
  // Filtered in SQL. Reading every raw payload to discover which carry a stream
  // is what exhausted the heap on SPEC-0055's first run, and these payloads now
  // carry ~28,000 damage entries each. Since SPEC-0085 (01.3-07) a decomposed
  // row's goldLostSteps may live in its own column rather than in `raw` —
  // either shape counts as present.
  sql`select match_id::text from match_replay_derived
      where (jsonb_exists(${goldLostRawColumn}, 'goldLostSteps') OR gold_lost_steps IS NOT NULL)
      order by match_id`,
);

const onDiskCohorts = new Map<string, number>();
for (const file of onDisk) {
  const matchId = Number(file.split(".")[0]);
  for (const cohort of cohortsOf.get(matchId) ?? ["(unlabelled)"]) {
    onDiskCohorts.set(cohort, (onDiskCohorts.get(cohort) ?? 0) + 1);
  }
}

console.log("## The population — the first line, before any percentage\n");
console.log(
  `**${onDisk.length} \`.dem\` file(s) on disk**, and ${bankedRows.length} ` +
    `banked row(s) carry \`goldLostSteps\`.\n`,
);
console.log("| cohort | replays on disk |");
console.log("| --- | ---: |");
for (const [cohort, count] of [...onDiskCohorts].sort((a, b) => b[1] - a[1])) {
  console.log(`| \`${cohort}\` | ${count} |`);
}
console.log(
  `\nThis stream is ENTITY state: it exists only in a \`.dem\`, so no banked ` +
    `combat-log row can recover it. The reachable population is exactly the ` +
    `files above plus every future acquisition — and \`replay:acquire\` ` +
    `deletes each replay after parsing it, while \`replay:reparse-local\` ` +
    `deliberately does not.\n`,
);

// =============================================================================
// §A.1 — the alignment validation
// =============================================================================

interface PairedDeath {
  matchId: number;
  heroId: number;
  clockSeconds: number;
  gold: number;
  band: string | undefined;
}

const ledger = {
  swept: 0,
  uncached: 0,
  unreadable: 0,
  noDeathStream: 0,
  measured: 0,
  steps: 0,
  paired: 0,
  unpaired: 0,
  excludedHeroUnresolved: 0,
  excludedNoDeaths: 0,
  deaths: 0,
  deathsWithoutStep: 0,
  stepsPreHorn: 0,
  unpairedPreHorn: 0,
};
const residuals: number[] = [];
const sweepPaired = new Map<number, { paired: number; steps: number }>();
for (const window of GOLD_LOST_WINDOW_SWEEP) {
  sweepPaired.set(window, { paired: 0, steps: 0 });
}
/** The same pairing under the SWAPPED seating. §A says the alignment IS the
 * seating proof, and a proof that tests one hypothesis is not one: a wrong
 * direction would otherwise arrive as a mute 0% with no diagnosis. */
const swapped = { paired: 0, steps: 0 };
const pairedDeaths: PairedDeath[] = [];
/** Deaths carrying no step, kept per (band, bucket) for the tail table. */
const steplessByCell = new Map<string, number>();

for (const row of bankedRows) {
  const matchId = Number(row.match_id);
  ledger.swept += 1;

  const cached = await cache.getMatch(matchId);
  if (cached === undefined) {
    ledger.uncached += 1;
    continue;
  }
  let steps: DerivedGoldLostStep[] | undefined;
  let deaths: DerivedHeroDeath[] | undefined;
  let band: string | undefined;
  try {
    const match = mapStratzMatch(cached);
    band =
      match.bracket === undefined ? undefined : bracketPairKey(match.bracket);
    const raw = await replays.getDerived(matchId);
    steps = readDerivedGoldLostSteps(raw, matchId);
    deaths = readDerivedHeroDeaths(raw, matchId);
  } catch {
    // A shape error on ONE row degrades the report by one row, never aborts.
    ledger.unreadable += 1;
    continue;
  }
  if (steps === undefined) continue;
  if (deaths === undefined) {
    // Not an orphan and not a failure: a match with no banked death stream is
    // OUTSIDE the population being paired. Counting its steps as unpaired is
    // the SPEC-0049 trap exactly — 82,306 reported against a real 11.
    ledger.noDeathStream += 1;
    continue;
  }

  ledger.measured += 1;
  ledger.steps += steps.length;
  ledger.deaths += deaths.length;
  ledger.stepsPreHorn += steps.filter((s) => s.clockSeconds < 0).length;

  const aligned = pairGoldLostSteps(steps, deaths);
  ledger.paired += aligned.pairs.length;
  ledger.unpaired += aligned.unpairedSteps.length;
  ledger.unpairedPreHorn += aligned.unpairedSteps.filter(
    (s) => s.clockSeconds < 0,
  ).length;
  ledger.deathsWithoutStep += aligned.deathsWithoutStep.length;
  for (const { reason } of aligned.excluded) {
    if (reason === "hero-unresolved") ledger.excludedHeroUnresolved += 1;
    else ledger.excludedNoDeaths += 1;
  }
  for (const pair of aligned.pairs) {
    residuals.push(pair.residualSeconds);
    pairedDeaths.push({
      matchId,
      heroId: pair.step.heroId,
      clockSeconds: pair.death.clockSeconds,
      gold: goldLostBy(pair),
      band,
    });
  }
  for (const death of aligned.deathsWithoutStep) {
    const key = `${band ?? "(no bracket)"}|${bucketOf(death.clockSeconds)}`;
    steplessByCell.set(key, (steplessByCell.get(key) ?? 0) + 1);
  }

  for (const window of GOLD_LOST_WINDOW_SWEEP) {
    const swept = pairGoldLostSteps(steps, deaths, { windowSeconds: window });
    const entry = sweepPaired.get(window)!;
    entry.paired += swept.pairs.length;
    entry.steps += swept.pairs.length + swept.unpairedSteps.length;
  }

  // The seating proof's other half. The step's hero is resolved by the parser
  // from its slot, so the swap is applied to the SLOT and re-resolved through
  // the roster this match's own steps already name.
  const heroBySlot = new Map<number, number>();
  for (const step of steps)
    if (step.heroId !== 0) heroBySlot.set(step.slot, step.heroId);
  const swappedSteps = steps.map((step) => ({
    ...step,
    heroId: heroBySlot.get((step.slot + 5) % 10) ?? 0,
  }));
  const swapAligned = pairGoldLostSteps(swappedSteps, deaths);
  swapped.paired += swapAligned.pairs.length;
  swapped.steps += swapAligned.pairs.length + swapAligned.unpairedSteps.length;
}

const population = ledger.paired + ledger.unpaired;
const pairingRate = population === 0 ? 0 : ledger.paired / population;

console.log("## §A.1 — the alignment validation\n");
console.log("| count | value |");
console.log("| --- | ---: |");
console.log(`| banked rows swept | ${ledger.swept} |`);
console.log(`| — no cached match payload | ${ledger.uncached} |`);
console.log(`| — unreadable derived row | ${ledger.unreadable} |`);
console.log(
  `| — no banked hero-death stream (outside the population) | ${ledger.noDeathStream} |`,
);
console.log(`| **matches measured** | **${ledger.measured}** |`);
console.log(`| positive steps banked | ${ledger.steps} |`);
console.log(
  `| — excluded: slot never resolved to a hero | ${ledger.excludedHeroUnresolved} |`,
);
console.log(
  `| — excluded: hero has no death in the stream | ${ledger.excludedNoDeaths} |`,
);
console.log(`| **steps in the paired population** | **${population}** |`);
console.log(`| paired | ${ledger.paired} |`);
console.log(`| unpaired (over that same population) | ${ledger.unpaired} |`);
console.log(`| banked hero deaths | ${ledger.deaths} |`);

residuals.sort((a, b) => a - b);
console.log(
  `\n**Pairing rate: ${ledger.paired}/${population} ` +
    `(${pct(ledger.paired, population)})** at the pre-registered ` +
    `±${GOLD_LOST_WINDOW_SECONDS} s. Residual |step − death|: ` +
    `p50 ${fixed(quantile(residuals, 0.5))} s, ` +
    `p95 ${fixed(quantile(residuals, 0.95))} s.\n`,
);

console.log("### The four-window sweep, pre-registered\n");
console.log("| window | paired | population | rate |");
console.log("| ---: | ---: | ---: | ---: |");
for (const window of GOLD_LOST_WINDOW_SWEEP) {
  const entry = sweepPaired.get(window)!;
  const vote = window === GOLD_LOST_WINDOW_SECONDS ? " ← votes" : "";
  console.log(
    `| ±${window} s | ${entry.paired} | ${entry.steps} | ` +
      `${pct(entry.paired, entry.steps)}${vote} |`,
  );
}
console.log(
  `\nA window that only works at ±10 s is a different claim from one that ` +
    `works at ±1 s, which is why the table says which we have.\n`,
);

console.log("### The seating, tested in both directions\n");
console.log(
  `The parser banks Radiant index 0–4 as slots 0–4 and Dire 0–4 as slots 5–9. ` +
    `That is a hypothesis, and §A says the alignment IS its proof — so here is ` +
    `the same pairing with the two halves swapped:\n`,
);
console.log("| seating | paired | population | rate |");
console.log("| --- | ---: | ---: | ---: |");
console.log(
  `| as banked | ${ledger.paired} | ${population} | ${pct(ledger.paired, population)} |`,
);
console.log(
  `| swapped | ${swapped.paired} | ${swapped.steps} | ${pct(swapped.paired, swapped.steps)} |`,
);

console.log("\n### Pre-horn steps, as a diagnostic and NOT as an exclusion\n");
console.log(
  `${ledger.stepsPreHorn} of ${ledger.steps} step(s) happen before the horn, ` +
    `and ${ledger.unpairedPreHorn} of the ${ledger.unpaired} unpaired one(s) ` +
    `are among them. **They stay in the denominator.** Filtering them out ` +
    `after seeing the data is exactly the post-hoc choice pre-registration ` +
    `exists to stop, so the rate above is the unfiltered one and this line is ` +
    `the characterisation.\n`,
);

const verdict =
  pairingRate >= PAIRING_BAR
    ? `**MET** — ≥${(100 * PAIRING_BAR).toFixed(0)}%.`
    : pairingRate >= PAIRING_FLOOR
      ? `**MISSED, above the floor** — between ${(100 * PAIRING_FLOOR).toFixed(0)}% and ${(100 * PAIRING_BAR).toFixed(0)}%. The number is the deliverable and the founder decides (SPEC-0056 precedent).`
      : `**BELOW ${(100 * PAIRING_FLOOR).toFixed(0)}%** — the extraction is recorded UNVALIDATED, §B stops here and no detector is licensed.`;
console.log(`### The bar\n\n${verdict}\n`);

if (pairingRate < PAIRING_FLOOR) {
  console.log(
    "Stopping before §B.1 as pre-registered. Nothing below this line was run.\n",
  );
  await db.$client.end();
  process.exit(0);
}

// =============================================================================
// §B.1 — shape
// =============================================================================

console.log("## §B.1 — shape\n");
console.log("### Deaths with no step — the empty-pocket tail\n");
console.log(
  `${ledger.deathsWithoutStep} of ${ledger.paired + ledger.deathsWithoutStep} ` +
    `death(s) of resolved heroes carry no step ` +
    `(${pct(ledger.deathsWithoutStep, ledger.paired + ledger.deathsWithoutStep)}).\n`,
);
console.log(
  `**This is not a join failure and the bar above deliberately does not count ` +
    `it as one.** A death with an empty pocket produces no step at all, so ` +
    `«every death carries a step» is false by construction — this is the other ` +
    `tail of the very quantity being measured.\n`,
);

const byBucket = new Map<number, number[]>();
for (const death of pairedDeaths) {
  const bucket = bucketOf(death.clockSeconds);
  const list = byBucket.get(bucket) ?? [];
  list.push(death.gold);
  byBucket.set(bucket, list);
}

console.log("### Gold lost per death, by game-minute\n");
console.log(
  `Buckets fixed in the spec before the run, so the data cannot pick the ` +
    `flattering width.\n`,
);
console.log("| minute | n | p50 gold | p90 gold | stepless deaths |");
console.log("| --- | ---: | ---: | ---: | ---: |");
for (const [bucket, golds] of [...byBucket].sort((a, b) => a[0] - b[0])) {
  golds.sort((a, b) => a - b);
  let stepless = 0;
  for (const [key, count] of steplessByCell) {
    if (key.endsWith(`|${bucket}`)) stepless += count;
  }
  console.log(
    `| ${bucketLabel(bucket)} | ${golds.length} | ` +
      `${quantile(golds, 0.5).toFixed(0)} | ${quantile(golds, 0.9).toFixed(0)} | ` +
      `${stepless} |`,
  );
}

// =============================================================================
// §B.2 — the comparison, and its pre-registered kill rules
// =============================================================================

console.log("\n## §B.2 — the bracket comparison\n");

const cells = new Map<string, number[]>();
for (const death of pairedDeaths) {
  if (death.band === undefined) continue;
  const key = `${death.band}|${bucketOf(death.clockSeconds)}`;
  const list = cells.get(key) ?? [];
  list.push(death.gold);
  cells.set(key, list);
}
const admitted = new Map<string, number[]>();
const thin: string[] = [];
for (const [key, golds] of cells) {
  if (golds.length >= CELL_MIN_DEATHS) {
    golds.sort((a, b) => a - b);
    admitted.set(key, golds);
  } else {
    thin.push(`${key} (${golds.length})`);
  }
}
const bandsWithACell = new Set(
  [...admitted.keys()].map((key) => key.split("|")[0]!),
);

console.log(
  `Reference: our own corpus, keyed by (bracket × 5-minute bucket), minimum ` +
    `**${CELL_MIN_DEATHS} deaths per cell**. A cell below the minimum is ` +
    `ABSENT, never present with zeros (SPEC-0040, ADR-0017).\n`,
);
console.log(
  `${admitted.size} cell(s) clear the minimum, across ` +
    `${bandsWithACell.size} bracket(s). ` +
    `${thin.length} cell(s) are below it and are named rather than padded.\n`,
);
if (thin.length > 0) {
  console.log(`Thin cells: ${thin.slice(0, 20).join(", ")}`);
  if (thin.length > 20) console.log(`…and ${thin.length - 20} more.`);
  console.log("");
}

if (bandsWithACell.size < 2) {
  console.log(
    `### Kill rule (ii) — NO REFERENCE\n\n` +
      `Fewer than two brackets have a cell clearing the ${CELL_MIN_DEATHS}-death ` +
      `minimum, so §B.2 is recorded **not-yet-measurable** and §C is not ` +
      `licensed. **This is a coverage fact and never a reason to lower the ` +
      `minimum or to compare against a global median.**\n`,
  );
  // What is missing is stated as the DISTANCE of the best runner-up cell, not
  // as a total: the corpus already holds more priced deaths than 2×the minimum,
  // and they are simply in the wrong cells. A «you need N more deaths» headline
  // computed against the grand total would read as almost-there when the real
  // shortfall is that one band owns nearly everything.
  const runnerUp = [...cells]
    .filter(([key]) => !bandsWithACell.has(key.split("|")[0]!))
    .sort((a, b) => b[1].length - a[1].length)[0];
  console.log(
    `What would open it: an acquisition wave that puts replays from a SECOND ` +
      `rank band on disk. The on-disk population above is the whole reachable ` +
      `set, and it spans ` +
      `${[...onDiskCohorts.keys()].join(", ") || "no labelled cohort"}.\n`,
  );
  console.log(
    runnerUp === undefined
      ? `No second bracket appears in the priced deaths at all, so the ` +
          `shortfall is a whole band rather than a cell.\n`
      : `**The shortfall is not a total, it is a distribution.** ` +
          `${pairedDeaths.filter((d) => d.band !== undefined).length} priced ` +
          `deaths carry a bracket — comfortably more than 2×${CELL_MIN_DEATHS} — ` +
          `but they are in the wrong cells: the best cell outside the admitted ` +
          `bracket is \`${runnerUp[0]}\` with ${runnerUp[1].length}, ` +
          `**${CELL_MIN_DEATHS - runnerUp[1].length} short**. At today's yield ` +
          `of ~${Math.round(pairedDeaths.length / Math.max(1, ledger.measured))} ` +
          `priced deaths per replay, spread across ten players and nine buckets, ` +
          `that is a wave of replays whose vendor bracket label is the second ` +
          `band — not simply more replays.\n`,
  );
  console.log(
    `§C does not ship. The insight id \`economy.gold-lost-to-death\` stays ` +
      `unwritten, which is what «licensed only by §B passing its own bars» ` +
      `means.\n`,
  );
  await db.$client.end();
  process.exit(0);
}

// Reached only when two brackets have a reference. Kept small deliberately: on
// today's population it does not run, and code nobody has executed against real
// data is not evidence of anything.
console.log("### The reference table\n");
console.log("| bracket | minute | n | p50 | p90 |");
console.log("| --- | --- | ---: | ---: | ---: |");
for (const [key, golds] of [...admitted].sort()) {
  const [band, bucket] = key.split("|");
  console.log(
    `| ${bracketPairLabel(band as never)} | ${bucketLabel(Number(bucket))} | ` +
      `${golds.length} | ${quantile(golds, 0.5).toFixed(0)} | ` +
      `${quantile(golds, 0.9).toFixed(0)} |`,
  );
}

console.log("\n### The sensitivity column, and kill rule (i)\n");
console.log("| «expensive» is ≥ | reports with ≥1 such death, per 100 |");
console.log("| ---: | ---: |");
const reportsWithExpensive = new Map<number, Set<string>>();
const reportKeys = new Set<string>();
for (const death of pairedDeaths) {
  if (death.band === undefined) continue;
  reportKeys.add(`${death.matchId}|${death.heroId}`);
  const cell = admitted.get(`${death.band}|${bucketOf(death.clockSeconds)}`);
  if (cell === undefined) continue;
  const median = quantile(cell, 0.5);
  for (const multiple of EXPENSIVE_MULTIPLE_SWEEP) {
    if (death.gold >= multiple * median) {
      const set = reportsWithExpensive.get(multiple) ?? new Set<string>();
      set.add(`${death.matchId}|${death.heroId}`);
      reportsWithExpensive.set(multiple, set);
    }
  }
}
for (const multiple of EXPENSIVE_MULTIPLE_SWEEP) {
  const hit = reportsWithExpensive.get(multiple)?.size ?? 0;
  const per100 = reportKeys.size === 0 ? 0 : (100 * hit) / reportKeys.size;
  const vote = multiple === EXPENSIVE_MULTIPLE ? " ← votes" : "";
  console.log(`| ${multiple}× | ${per100.toFixed(1)}${vote} |`);
}

const votingHit = reportsWithExpensive.get(EXPENSIVE_MULTIPLE)?.size ?? 0;
const votingPer100 =
  reportKeys.size === 0 ? 0 : (100 * votingHit) / reportKeys.size;
console.log(
  votingPer100 < KILL_RULE_I_PER_100
    ? `\n### Kill rule (i) — THE MINUTE EXPLAINS IT\n\n` +
        `${votingPer100.toFixed(1)} per 100 covered reports carry a death above ` +
        `the ${EXPENSIVE_MULTIPLE}× bar, against a pre-registered ${KILL_RULE_I_PER_100}. ` +
        `The direction is recorded dead here and in EVENT-SOURCES, and §C does ` +
        `not ship. A quantity that only says «you died late» is the clock ` +
        `wearing a gold sign.\n`
    : `\n### Kill rule (i) — NOT FIRED\n\n` +
        `${votingPer100.toFixed(1)} per 100 covered reports carry a death above ` +
        `the ${EXPENSIVE_MULTIPLE}× bar, against a pre-registered ${KILL_RULE_I_PER_100}. ` +
        `Every cross-bracket difference above is a CORRELATE, never a cause.\n`,
);

await db.$client.end();
