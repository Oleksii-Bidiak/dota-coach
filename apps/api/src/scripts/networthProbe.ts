import { inArray } from "drizzle-orm";

import { corpusLabels, matches } from "../db/schema";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Net-worth swing — PRE-FLIGHT measurement, before SPEC-0032 wave E3 writes a
 * line of production code. **0 vendor calls**: reads the `matches` jsonb cache
 * and `corpus_labels` only.
 *
 *   pnpm probe:networth
 *
 * The house pattern is `4fb7267` (SPEC-0043's pre-flight, which killed the
 * percentile bar before it shipped) and `probe:lane-duel`: measure the field
 * the plan assumes, and let the number pick the design.
 *
 * C6 («близька гра — не змогли дотиснути») is the only claim class whose
 * evidence is not already computed by a detector, and the field it needs —
 * `networthPerMinute` — is REQUESTED by our query (`queries.ts:214`) and mapped
 * nowhere. Its corpus coverage is therefore unknown, and it cannot be assumed:
 * the neighbouring `radiantNetworthLeads` belongs to STRATZ's deep-payload
 * cluster, which is present on 1137/1615 account matches and **5 of 521**
 * public ones (measured 2026-08-09, `itemPurchaseFieldProbe`). If
 * `networthPerMinute` lives in that same cluster, C6 renders «not covered» on
 * nearly every public report and the Done entry has to say so.
 *
 * Four questions, each of which the plan deferred to this measurement:
 *
 *  1. On what share of the corpus do ALL TEN players carry the series? Per
 *     cohort, because the cluster above is a cohort effect wearing a coverage
 *     mask.
 *  2. On what share is `radiantNetworthLeads` present?
 *  3. **On the overlap, do the two sources agree?** The per-player sum
 *     (radiant − dire) against the direct series. This is a cross-check, NOT a
 *     runtime fallback: the founder's SPEC-0042 constraint (a) — «two sources
 *     for one feature is a defect, not a workaround» — applies directly, so
 *     production reads exactly one series and this run picks which.
 *  4. What is the SCALE of the two numbers C6 will state (the viewer team's
 *     peak lead, and the final gap), so the copy is written against a
 *     distribution rather than against one frozen case?
 *
 * Two shape facts already measured on the frozen case `8900951296`, asserted
 * here so a payload that breaks them is loud rather than silently wrong:
 *
 *  - `networthPerMinute` carries LEVELS, not increments (590, 756, … 17 648).
 *    The analogy to `lastHitsPerMinute` — which IS increments and gets
 *    cumulated in `map.ts:109` — is false, and following it would turn a
 *    net-worth curve into a meaningless running total.
 *  - The two series are OFFSET BY ONE: 55 per-player entries against 56 in
 *    `radiantNetworthLeads`, aligning as `nw[t] ↔ leads[t + 1]`. Reading them
 *    index-for-index would shift every minute by one.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — this probe reads the corpus cache");
  process.exit(1);
}

const db = createDb(env.DATABASE_URL);

interface RawPlayer {
  isRadiant?: boolean | null;
  networth?: number | null;
  stats?: { networthPerMinute?: number[] | null } | null;
}

interface RawMatch {
  players?: RawPlayer[] | null;
  radiantNetworthLeads?: number[] | null;
  durationSeconds?: number | null;
  didRadiantWin?: boolean | null;
}

/** Cohort family, so «public» is one bucket rather than four rank bands. */
function familyOf(cohort: string | undefined): string {
  if (cohort === undefined) return "unlabelled";
  if (cohort.startsWith("account:")) return "account";
  if (cohort.startsWith("public:")) return "public";
  return cohort;
}

interface Tally {
  matches: number;
  allTenSeries: number;
  leadsPresent: number;
  both: number;
  /** Matches where the two sources disagree at any minute beyond ROUNDING. */
  disagreeing: number;
}

const emptyTally = (): Tally => ({
  matches: 0,
  allTenSeries: 0,
  leadsPresent: 0,
  both: 0,
  disagreeing: 0,
});

/**
 * The lead series as the per-player sum: radiant total minus dire total at each
 * minute the whole lobby has a value for. Absent unless all ten carry a series,
 * because a missing player is a missing side of the subtraction — the same
 * absence rule `findSpaceCreationRuns` applies to a missing position stream.
 */
function leadsFromPlayers(players: RawPlayer[]): number[] | undefined {
  if (players.length !== 10) return undefined;
  const series = players.map((p) => p.stats?.networthPerMinute);
  if (series.some((s) => !Array.isArray(s) || s.length === 0)) return undefined;
  const minutes = Math.min(...series.map((s) => s!.length));
  const leads: number[] = [];
  for (let minute = 0; minute < minutes; minute += 1) {
    let radiant = 0;
    let dire = 0;
    players.forEach((player, index) => {
      const value = series[index]![minute] ?? 0;
      if (player.isRadiant === true) radiant += value;
      else dire += value;
    });
    leads.push(radiant - dire);
  }
  return leads;
}

/** Largest |difference| between the two sources, honouring the measured +1 offset. */
function sourceGap(
  fromPlayers: number[],
  leads: number[],
): { maxDelta: number; compared: number } {
  let maxDelta = 0;
  let compared = 0;
  for (let t = 0; t < fromPlayers.length; t += 1) {
    const theirs = leads[t + 1];
    if (theirs === undefined) continue;
    compared += 1;
    maxDelta = Math.max(maxDelta, Math.abs(fromPlayers[t]! - theirs));
  }
  return { maxDelta, compared };
}

const percentile = (sorted: number[], p: number): number =>
  sorted.length === 0
    ? 0
    : sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]!;

async function main(): Promise<void> {
  const labelRows = await db
    .select({ matchId: corpusLabels.matchId, cohort: corpusLabels.cohort })
    .from(corpusLabels);
  const cohortOf = new Map<number, string>();
  for (const row of labelRows) cohortOf.set(row.matchId, row.cohort);

  const tallies = new Map<string, Tally>();
  const peakLeads: number[] = [];
  const finalGaps: number[] = [];
  const levelsNotIncrements: { levels: number; suspectIncrements: number } = {
    levels: 0,
    suspectIncrements: 0,
  };
  const offsets = new Map<number, number>();
  let worstDelta = 0;
  let worstMatch = 0;

  function tallyOne(matchId: number, raw: RawMatch): void {
    const family = familyOf(cohortOf.get(matchId));
    const tally = tallies.get(family) ?? emptyTally();
    tallies.set(family, tally);
    tally.matches += 1;

    const players = raw.players ?? [];
    const fromPlayers = leadsFromPlayers(players);
    const leads = Array.isArray(raw.radiantNetworthLeads)
      ? raw.radiantNetworthLeads
      : undefined;
    if (fromPlayers !== undefined) tally.allTenSeries += 1;
    if (leads !== undefined) tally.leadsPresent += 1;

    // Shape check 1: a net-worth series is a LEVEL series, so it rises and its
    // last value is near the player's final `networth`. An increment series
    // would sum to it instead, which is an order of magnitude apart.
    const sample = players[0];
    const sampleSeries = sample?.stats?.networthPerMinute;
    if (Array.isArray(sampleSeries) && sampleSeries.length > 1) {
      const last = sampleSeries[sampleSeries.length - 1] ?? 0;
      const total = sample?.networth ?? 0;
      if (total > 0 && last > total * 0.5) levelsNotIncrements.levels += 1;
      else levelsNotIncrements.suspectIncrements += 1;
    }

    if (fromPlayers !== undefined && leads !== undefined) {
      tally.both += 1;
      // Shape check 2: record the length offset rather than assuming +1.
      const offset = leads.length - fromPlayers.length;
      offsets.set(offset, (offsets.get(offset) ?? 0) + 1);
      const { maxDelta } = sourceGap(fromPlayers, leads);
      if (maxDelta > 0) tally.disagreeing += 1;
      if (maxDelta > worstDelta) {
        worstDelta = maxDelta;
        worstMatch = matchId;
      }
    }

    // Scale of what C6 would say, from the viewer-blind team perspective:
    // the radiant side's peak and final. Sign per viewer is a runtime concern.
    const series = fromPlayers ?? leads;
    if (series !== undefined && series.length > 0) {
      peakLeads.push(Math.max(...series.map((v) => Math.abs(v))));
      finalGaps.push(Math.abs(series[series.length - 1]!));
    }
  }

  // Batched, and each batch announces itself BEFORE its work. One `select`
  // over every `raw` payload pulls the whole corpus into a single array —
  // gigabytes of jsonb — and a loop with no per-batch line is indistinguishable
  // from a hung one (both measured 2026-08-06, the backfill night). Only the
  // tallies survive a batch, so this runs in constant memory.
  const ids = await db.select({ matchId: matches.matchId }).from(matches);
  const BATCH = 100;
  const batchCount = Math.ceil(ids.length / BATCH);
  console.log(`reading ${ids.length} cached matches in ${batchCount} batches…`);
  for (let start = 0; start < ids.length; start += BATCH) {
    const batch = ids.slice(start, start + BATCH).map((r) => r.matchId);
    console.log(`  batch ${start / BATCH + 1}/${batchCount}`);
    const page = await db
      .select({ matchId: matches.matchId, raw: matches.raw })
      .from(matches)
      .where(inArray(matches.matchId, batch));
    for (const row of page) tallyOne(row.matchId, row.raw as RawMatch);
  }

  console.log(`\n## Net-worth series coverage (0 vendor calls)\n`);
  console.log(
    "cohort        matches  all-ten series      radiantNetworthLeads    both   disagreeing",
  );
  for (const [family, tally] of [...tallies.entries()].sort()) {
    const pct = (n: number) =>
      tally.matches === 0
        ? "  0.0%"
        : `${((n / tally.matches) * 100).toFixed(1)}%`;
    console.log(
      `${family.padEnd(13)} ${String(tally.matches).padStart(7)}  ` +
        `${String(tally.allTenSeries).padStart(6)} (${pct(tally.allTenSeries).padStart(6)})  ` +
        `${String(tally.leadsPresent).padStart(6)} (${pct(tally.leadsPresent).padStart(6)})  ` +
        `${String(tally.both).padStart(6)}  ${String(tally.disagreeing).padStart(6)}`,
    );
  }

  console.log(`\n## Shape checks — the two facts the plan asserts\n`);
  console.log(
    `  levels (last value > half the final networth): ${levelsNotIncrements.levels}`,
  );
  console.log(
    `  suspect increments:                            ${levelsNotIncrements.suspectIncrements}`,
  );
  console.log(
    `  length offsets (leads.length − players.length): ` +
      [...offsets.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(
          ([offset, count]) => `${offset >= 0 ? "+" : ""}${offset}: ${count}`,
        )
        .join(", "),
  );
  console.log(
    `  worst source disagreement: ${worstDelta} gold (match ${worstMatch})`,
  );

  const sortedPeaks = [...peakLeads].sort((a, b) => a - b);
  const sortedFinals = [...finalGaps].sort((a, b) => a - b);
  console.log(`\n## Scale of what C6 would state (n=${peakLeads.length})\n`);
  console.log(
    `  peak |lead|   p10 ${percentile(sortedPeaks, 0.1)}  p50 ${percentile(sortedPeaks, 0.5)}  p90 ${percentile(sortedPeaks, 0.9)}`,
  );
  console.log(
    `  final |gap|   p10 ${percentile(sortedFinals, 0.1)}  p50 ${percentile(sortedFinals, 0.5)}  p90 ${percentile(sortedFinals, 0.9)}`,
  );
  console.log(
    `\nThe SOURCE decision belongs to whichever column covers more, and the\n` +
      `other stays a cross-check here rather than a runtime fallback\n` +
      `(SPEC-0042 constraint (a): two sources for one feature is a defect).\n`,
  );
}

try {
  await main();
} finally {
  // The house pattern (`spaceProbe`, `laneDuelProbe`): close the pool or the
  // process hangs after the last line prints, which reads as a stuck run.
  await db.$client.end();
}
