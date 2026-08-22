import { inArray } from "drizzle-orm";

import { heroName } from "@dotacoach/core";

import { matches } from "../db/schema";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:death-events` — the LENGTH half of the `deathEvents` shape
 * defect, measured against the bar `docs/specs/0081-death-events-shape.md`
 * froze before this probe's first run. **0 vendor calls, structurally**: no
 * vendor client is constructed in this file. Reads `matches.raw` (the STRATZ
 * jsonb cache, ADR-0006) one batch at a time and writes nothing.
 *
 * Plan 01's self-attribution arm already ships in
 * `packages/dota-client/src/stratz/map.ts`'s `deathEvents()` — it drops a
 * self-attributed entry ONLY when doing so makes the array's length agree
 * EXACTLY with the vendor's own `deaths` scalar. This probe re-derives that
 * same arithmetic directly off the RAW payload (not through `mapStratzMatch`,
 * so it can see both the "before" and "after" state of the arm in one pass)
 * and asks the question the self-attribution arm cannot answer: after it has
 * run, how many player-slots STILL disagree with `deaths` in LENGTH — the
 * population 0081's length arm exists for.
 *
 * Batched reading follows `networthProbe.ts`'s pattern, not `goldLostProbe.ts`'s
 * (which streams via `match_replay_derived`): a single `select` over every
 * `raw` payload pulls the whole corpus into one array — gigabytes of jsonb —
 * and Phase 1.1 measured two OOM incidents from exactly that mistake
 * (`probe:attribution` at 12 GB). This probe reads ids first, then pages
 * through 200 raw payloads at a time, and only the running tallies survive a
 * batch, so it runs in constant memory regardless of corpus size.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — this probe reads the corpus cache");
  process.exit(1);
}

const db = createDb(env.DATABASE_URL);

// --- 0081's frozen bar, quoted here so this file's own PASS/FAIL labels can
// never drift from the spec without both files changing together. ----------
const USEFULNESS_CEILING = 0.02; // <= 2.0% of player-slots
const NECESSITY_FLOOR = 100; // >= 100 disagreeing player-slots
const CONTROL_KILL_THRESHOLD = 0.005; // < 0.5% disagreement on the control field

interface RawDeathEvent {
  time: number;
  attacker?: number | null;
}
interface RawPlayer {
  heroId?: number | null;
  deaths?: number | null;
  numLastHits?: number | null;
  stats?: {
    deathEvents?: RawDeathEvent[] | null;
    lastHitsPerMinute?: number[] | null;
  } | null;
}
interface RawMatch {
  players?: RawPlayer[] | null;
  durationSeconds?: number | null;
}

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((100 * part) / whole).toFixed(3)}%`;

let population = 0;
let matchesExamined = 0;

let selfSlots = 0;
let selfEntries = 0;
let closingSlots = 0;
let notClosingSlots = 0;
let notClosingEntries = 0;

let postArmDisagree = 0;
let postArmDisagreeFromSelfAttributed = 0;
let postArmDisagreeFromNoSelfAttribution = 0;

const blastRadiusMatches = new Set<number>();
const blastRadiusAmongEligible = new Set<number>();
let rotationEligibleToday = 0;

let duplicatePairs = 0;

const heroEntryCount = new Map<number, number>();

let lastHitsSlots = 0;
let lastHitsSumExact = 0;
let lastHitsLengthExact = 0;

const ids = await db.select({ matchId: matches.matchId }).from(matches);
const BATCH = 200;
const batchCount = Math.ceil(ids.length / BATCH);
console.log(
  "# The deathEvents LENGTH arm — measured against 0081's frozen bar\n",
);
console.log("0 vendor calls; nothing written to the corpus.\n");
console.log(`reading ${ids.length} cached matches in ${batchCount} batches…\n`);

for (let start = 0; start < ids.length; start += BATCH) {
  const batch = ids.slice(start, start + BATCH).map((r) => r.matchId);
  const page = await db
    .select({ matchId: matches.matchId, raw: matches.raw })
    .from(matches)
    .where(inArray(matches.matchId, batch));

  for (const row of page) {
    const raw = row.raw as RawMatch;
    const matchId = Number(row.matchId);
    matchesExamined += 1;
    const durationSeconds = raw.durationSeconds ?? 0;
    const players = raw.players ?? [];

    // A match is "rotation-eligible today" when `rotationKills` can be
    // computed for it AT ALL right now (packages/core/src/analysis/rotations.ts:53
    // gates on every one of the ten carrying a `deathEvents` array). Only
    // these matches can LOSE the capability under the length arm — a match
    // that never had it cannot lose it.
    const eligibleToday =
      players.length === 10 &&
      players.every(
        (p) =>
          p.stats?.deathEvents !== undefined && p.stats?.deathEvents !== null,
      );
    if (eligibleToday) rotationEligibleToday += 1;

    for (const p of players) {
      const events = p.stats?.deathEvents;
      if (events === undefined || events === null) continue;
      population += 1;

      const heroId = p.heroId ?? -1;
      const deaths = p.deaths ?? 0;
      const selfCount = events.filter((e) => e.attacker === heroId).length;

      let closesForArm = false;
      if (selfCount > 0) {
        selfSlots += 1;
        selfEntries += selfCount;
        closesForArm = events.length - selfCount === deaths;
        if (closesForArm) {
          closingSlots += 1;
        } else {
          notClosingSlots += 1;
          notClosingEntries += selfCount;
          heroEntryCount.set(
            heroId,
            (heroEntryCount.get(heroId) ?? 0) + selfCount,
          );
        }
      }

      // The state the SURVIVING array is in after Plan 01's self-attribution
      // arm has run — closesForArm removes the self-attributed entries;
      // otherwise the array is untouched (including a genuine self-kill,
      // e.g. Pudge's Rot, whose length already agrees with `deaths`).
      const postArmLength = closesForArm
        ? events.length - selfCount
        : events.length;
      if (postArmLength !== deaths) {
        postArmDisagree += 1;
        if (selfCount > 0) postArmDisagreeFromSelfAttributed += 1;
        else postArmDisagreeFromNoSelfAttribution += 1;

        blastRadiusMatches.add(matchId);
        if (eligibleToday) blastRadiusAmongEligible.add(matchId);

        // Duplicate (time, attacker) pairs within THIS non-closing array —
        // direct evidence about the vendor's mechanism, costs nothing to
        // count (eval/cases/data/8901170402.json shows this shape on heroId 34).
        const seen = new Map<string, number>();
        for (const e of events) {
          const key = `${e.time}|${e.attacker ?? "null"}`;
          seen.set(key, (seen.get(key) ?? 0) + 1);
        }
        for (const count of seen.values()) {
          if (count > 1) duplicatePairs += count - 1;
        }
      }

      const series = p.stats?.lastHitsPerMinute;
      if (series !== undefined && series !== null && series.length > 0) {
        lastHitsSlots += 1;
        const sum = series.reduce((s, v) => s + (v ?? 0), 0);
        if (sum === (p.numLastHits ?? Number.NaN)) lastHitsSumExact += 1;
        const expectedMinutes = Math.floor(durationSeconds / 60);
        if (series.length === expectedMinutes) lastHitsLengthExact += 1;
      }
    }
  }
  console.log(`  batch ${start / BATCH + 1}/${batchCount}`);
}

// =============================================================================
// 1. Population
// =============================================================================
console.log("\n## 1. Population\n");
console.log(
  `**${population} player-slot(s)** carry a \`stats.deathEvents\` array, ` +
    `across **${matchesExamined} matches examined**.\n`,
);

// =============================================================================
// 2. Self-attribution
// =============================================================================
console.log("## 2. Self-attribution\n");
console.log(
  `**${selfSlots} player-slot(s)** carry >=1 self-attributed entry ` +
    `(\`attacker === heroId\`) — **${selfEntries} self-attributed entries** total.\n`,
);
console.log("| split | player-slots | self-attributed entries |");
console.log("| --- | ---: | ---: |");
console.log(
  `| closes (Plan 01's self-attribution arm already fixes these) | ${closingSlots} | — |`,
);
console.log(
  `| does NOT close (survives the self-attribution arm untouched) | ${notClosingSlots} | ${notClosingEntries} |`,
);
console.log(
  `\nof the ${notClosingSlots} not-closing slots, some are genuine self-kills ` +
    `(the array's raw length ALREADY agrees with \`deaths\` — Pudge's Rot is ` +
    `the named case) and need no guard at all; the rest are the population §3 measures.\n`,
);

// =============================================================================
// 3. Length disagreement AFTER the self-attribution arm — THE bar
// =============================================================================
console.log(
  "## 3. Length disagreement after the self-attribution arm — the length arm's population\n",
);
const usefulnessRate = population === 0 ? 0 : postArmDisagree / population;
console.log(
  `**${postArmDisagree}/${population} (${pct(postArmDisagree, population)})** ` +
    `player-slots still disagree with \`deaths\` in length after Plan 01's arm has run.\n`,
);
console.log(
  `  - of which ${postArmDisagreeFromSelfAttributed} came from a self-attributed, ` +
    `not-closing slot, and ${postArmDisagreeFromNoSelfAttribution} carried NO ` +
    `self-attribution at all (a length mismatch unrelated to the Tinker/Meepo shape).\n`,
);
const usefulnessVerdict =
  usefulnessRate <= USEFULNESS_CEILING
    ? `PASS — ${pct(postArmDisagree, population)} <= ${(100 * USEFULNESS_CEILING).toFixed(1)}%`
    : `FAIL — ${pct(postArmDisagree, population)} > ${(100 * USEFULNESS_CEILING).toFixed(1)}%`;
const necessityVerdict =
  postArmDisagree >= NECESSITY_FLOOR
    ? `PASS — ${postArmDisagree} >= ${NECESSITY_FLOOR}`
    : `FAIL — ${postArmDisagree} < ${NECESSITY_FLOOR}`;
console.log(`**Usefulness ceiling (<= 2.0%): ${usefulnessVerdict}**`);
console.log(`**Necessity floor (>= 100 slots): ${necessityVerdict}**\n`);

// =============================================================================
// 4. The control — lastHitsPerMinute vs numLastHits
// =============================================================================
console.log("## 4. The control — lastHitsPerMinute vs numLastHits\n");
const sumDisagree = lastHitsSlots - lastHitsSumExact;
console.log(
  `**Sum reconciliation** (\`sum(lastHitsPerMinute) === numLastHits\`, the same ` +
    `arithmetic \`lastHitsAtTen\`/\`lastHitsByMinute\` already run in \`map.ts\`): ` +
    `${lastHitsSumExact}/${lastHitsSlots} (${pct(lastHitsSumExact, lastHitsSlots)}) exact, ` +
    `${pct(sumDisagree, lastHitsSlots)} disagree.\n`,
);
console.log(
  `**This reconciliation cannot be made exact** — \`map.ts\`'s own comment ` +
    `already documents a partial-reconciliation tail (75/120 exact on the frozen ` +
    `case set), and the ${pct(sumDisagree, lastHitsSlots)} disagreement here confirms ` +
    `it at corpus scale. Reporting it as the deciding control would be a fudged rate ` +
    `(0081 §Verification protocol's own instruction): the disagreement is a KNOWN, ` +
    `unrelated tail effect (the incomplete trailing minute), not a data-honesty defect ` +
    `of the kind \`deathEvents\` is being measured for.\n`,
);
const lengthDisagree = lastHitsSlots - lastHitsLengthExact;
console.log(
  `**Falling back to a comparison that CAN be made exact, per 0081's own escape ` +
    `hatch:** \`lastHitsPerMinute.length === floor(durationSeconds / 60)\` — ` +
    `${lastHitsLengthExact}/${lastHitsSlots} (${pct(lastHitsLengthExact, lastHitsSlots)}) exact, ` +
    `${pct(lengthDisagree, lastHitsSlots)} disagree. **This is the number read against ` +
    `0081's < 0.5% control kill threshold.**\n`,
);
const controlRate = lastHitsSlots === 0 ? 0 : lengthDisagree / lastHitsSlots;
const controlVerdict =
  controlRate < CONTROL_KILL_THRESHOLD
    ? `PASS (does not fire) — ${pct(lengthDisagree, lastHitsSlots)} < ${(100 * CONTROL_KILL_THRESHOLD).toFixed(1)}%`
    : `FAIL (fires) — ${pct(lengthDisagree, lastHitsSlots)} >= ${(100 * CONTROL_KILL_THRESHOLD).toFixed(1)}%`;
console.log(`**Control kill threshold (< 0.5%): ${controlVerdict}**\n`);

// =============================================================================
// 5. Blast-radius cost
// =============================================================================
console.log(
  "## 5. Blast-radius cost — matches that would lose rotationKills\n",
);
console.log(
  `**${blastRadiusMatches.size}/${matchesExamined} (${pct(blastRadiusMatches.size, matchesExamined)})** ` +
    `of ALL banked matches carry >=1 slot the length arm would drop to \`undefined\`.\n`,
);
console.log(
  `Of those, **${rotationEligibleToday}/${matchesExamined}** matches are ` +
    `rotation-eligible TODAY (all ten players already carry a \`deathEvents\` array, ` +
    `so \`rotationKills\` is computable right now — the length arm can only take this ` +
    `AWAY, never grant it). **${blastRadiusAmongEligible.size}/${rotationEligibleToday} ` +
    `(${pct(blastRadiusAmongEligible.size, rotationEligibleToday)})** of those would LOSE ` +
    `\`rotationKills\` entirely if the length arm shipped.\n`,
);

// =============================================================================
// 6. Hero distribution of the non-closing group
// =============================================================================
console.log(
  "## 6. Hero distribution of the non-closing group (by self-attributed entry count)\n",
);
const sorted = [...heroEntryCount.entries()].sort((a, b) => b[1] - a[1]);
console.log("| hero | self-attributed entries |");
console.log("| --- | ---: |");
for (const [heroId, count] of sorted.slice(0, 10)) {
  console.log(`| ${heroName(heroId)} (${heroId}) | ${count} |`);
}
console.log(
  `\n${sorted.length} distinct hero(es) appear in the non-closing group.\n`,
);
const tinkerEntries = heroEntryCount.get(34) ?? 0;
console.log(
  `**Does this corpus reproduce \`docs/BACKLOG.md\`'s cited 1,485/1,878 = 79.1% ` +
    `Tinker figure?** Here: Tinker carries ${tinkerEntries}/${notClosingEntries} ` +
    `(${pct(tinkerEntries, notClosingEntries)}) of the non-closing entries — ` +
    (tinkerEntries === 1485 ? "the SAME numerator BACKLOG cited, " : "") +
    `${Math.abs(tinkerEntries / notClosingEntries - 0.791) < 0.02 ? "reproduces" : "does NOT reproduce"} within 2 points of BACKLOG's 79.1%.\n`,
);

// =============================================================================
// 7. Duplicate entries
// =============================================================================
console.log(
  "## 7. Duplicate (time, attacker) pairs within non-closing arrays\n",
);
console.log(
  `**${duplicatePairs}** duplicate entr(ies) — direct evidence about the vendor's ` +
    `mechanism (\`eval/cases/data/8901170402.json\` shows this shape on heroId 34).\n`,
);

// =============================================================================
// Overall verdict — the kill rule, applied mechanically
// =============================================================================
console.log("## Overall verdict\n");
const usefulnessOk = usefulnessRate <= USEFULNESS_CEILING;
const necessityOk = postArmDisagree >= NECESSITY_FLOOR;
const controlOk = controlRate < CONTROL_KILL_THRESHOLD;
if (usefulnessOk && necessityOk && controlOk) {
  console.log(
    "**All three clauses PASS.** The length arm may ship (Task 2 SHIP form).",
  );
} else {
  const failedClauses = [
    !usefulnessOk ? "usefulness ceiling" : undefined,
    !necessityOk ? "necessity floor" : undefined,
    !controlOk ? "control" : undefined,
  ].filter((clause): clause is string => clause !== undefined);
  console.log(
    `**${failedClauses.join(" and ")} FAIL${failedClauses.length === 1 ? "s" : ""}.** ` +
      `Per 0081's kill rule the length arm is NOT shipped — the self-attribution ` +
      "arm stands alone and REPORT-02's length half is refused (Task 2 REFUSE form).",
  );
}

await db.$client.end();
