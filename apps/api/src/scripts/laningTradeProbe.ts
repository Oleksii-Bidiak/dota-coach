import { inArray } from "drizzle-orm";

import {
  analyzeMatch,
  isCoreRole,
  LANE_CS_DIFF_INSIGHT_ID,
  LANING_LAST_HITS_INSIGHT_ID,
  type Bracket,
  type HeroBenchmark,
  type Match,
  type PlayerPerformance,
  type Role,
} from "@dotacoach/core";
import { mapStratzHeroBenchmark, mapStratzMatch } from "@dotacoach/dota-client";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:laning-trade` — measures `docs/specs/0082-laning-trade-context.md`'s
 * four pre-registered clauses (B1–B4) against the corpus. **0 vendor calls**:
 * reads `matches.raw` (ADR-0006) and the `benchmarks` cache only, both through
 * the postgres cache adapter — no STRATZ/OpenDota client is ever constructed.
 * Batched 200 matches at a time, following `deathEventsProbe.ts`'s /
 * `networthProbe.ts`'s OOM-avoidance pattern (Phase 1.1 measured two 12 GB
 * OOM incidents from a single `select *` over the whole corpus).
 *
 * The predicate under test (0082 § Behaviour): own-side kills a player scored
 * inside a time window, read off the ALREADY-MAPPED `deathEvents` of the
 * OTHER nine players in the match — downstream of Plan 01/02's
 * self-attribution guard in `packages/dota-client/src/stratz/map.ts`
 * (this probe runs strictly after those plans, per 0082's threat register
 * T-01.2-07).
 *
 * B2/B3/B4 read whether `laningLastHits`/`laneCsDiff` actually FIRE by
 * calling the shipped, exported `analyzeMatch` for each core-role
 * player-slot — the SAME function the live report pipeline calls — rather
 * than re-deriving the severity thresholds here. This makes the "firing
 * population" the REAL one (0082's own read_first instruction), not an
 * approximation, and it resolves `laneCsDiff`'s lane-opponent pairing the
 * same way production does, without this file reimplementing
 * `laneOpponentOf`.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — this probe reads the corpus cache");
  process.exit(1);
}

const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);

// --- 0082's frozen bar, quoted here so this file's own PASS/FAIL labels can
// never drift from the spec without both files changing together. ----------
const B1_BASE_RATE_CEILING = 0.7; // direction dies at >= 0.70
const B2_USEFULNESS_FLOOR = 0.05; // must be >= 5.0%
const B3_USEFULNESS_CEILING = 0.5; // must be <= 50.0%
const B4_PLACEBO_MIN_GAP_PP = 5.0; // placebo must sit > 5.0 pp from B2/B3's pooled figure

const LANING_WINDOW_MAX_SECONDS = 600;
const PLACEBO_WINDOW_MIN_SECONDS = 600;
const PLACEBO_WINDOW_MAX_SECONDS = 1200;

/** "Any age" for offline benchmark reads (reportCandidates.ts's constant,
 * copied — direction, not freshness, matters for a probe). */
const BENCHMARK_ANY_AGE_MS = 100 * 365 * 24 * 60 * 60 * 1000;

interface RawDeathEvent {
  time: number;
  attacker?: number | null;
  /**
   * Fetched (`queries.ts:225`) but dropped at the zod boundary
   * (`schemas.ts:44-52`) — UNVERIFIED. Read here on the same shape as its
   * sibling `attacker` (a nullable heroId), purely descriptively, per 0082
   * § Non-goals: no clause in this probe rests on it.
   */
  assist?: number | null;
}
interface RawPlayer {
  heroId?: number | null;
  stats?: { deathEvents?: RawDeathEvent[] | null } | null;
}
interface RawMatch {
  players?: RawPlayer[] | null;
}

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((100 * part) / whole).toFixed(1)}%`;
const pp = (rateA: number, rateB: number): number => (rateA - rateB) * 100;

/**
 * Own-side kills the subject scored in `(minSeconds, maxSeconds]`, read off
 * the OTHER nine players' already-mapped `deathEvents` (0082 § Behaviour's
 * predicate, `laningKills`, generalised to an arbitrary window for B4's
 * placebo). `undefined` when any other player's `deathEvents` is
 * `undefined` — a coverage gap, never "zero kills" (0082's edge-case rule).
 */
function killsInWindow(
  subject: PlayerPerformance,
  match: Match,
  minSeconds: number,
  maxSeconds: number,
): number | undefined {
  let count = 0;
  for (const other of match.players) {
    if (other === subject) continue;
    if (other.deathEvents === undefined) return undefined;
    for (const death of other.deathEvents) {
      if (
        death.killerHeroId === subject.heroId &&
        death.timeSeconds > minSeconds &&
        death.timeSeconds <= maxSeconds
      ) {
        count += 1;
      }
    }
  }
  return count;
}

const benchmarkCache = new Map<string, HeroBenchmark | undefined>();
async function benchmarkFor(
  heroId: number,
  bracket: Bracket,
  role: Role,
): Promise<HeroBenchmark | undefined> {
  const key = `${heroId}/${bracket}/${role}`;
  if (!benchmarkCache.has(key)) {
    const raw = await cache.getBenchmark(heroId, bracket, BENCHMARK_ANY_AGE_MS);
    let benchmark: HeroBenchmark | undefined;
    try {
      benchmark =
        raw === undefined
          ? undefined
          : mapStratzHeroBenchmark(raw, heroId, bracket, role);
    } catch {
      // Mirrors reportCandidates.ts: a payload the current mapper cannot
      // read is "no benchmark", not a crash.
      benchmark = undefined;
    }
    benchmarkCache.set(key, benchmark);
  }
  return benchmarkCache.get(key);
}

// =============================================================================
// Running tallies
// =============================================================================
let matchesExamined = 0;
// A cached `raw` payload the current `mapStratzMatch` cannot read — tracked
// separately from `analyzeErrors` below (a different failure mode: this one
// never reaches `matchesExamined`, so a silent drop here would be invisible
// in every count downstream) (WR-03, 01.2 code review).
let mapErrors = 0;

// B1 — base rate over every core-role, lastHitsAtTen-carrying player-slot.
let b1Population = 0;
let b1Evaluable = 0;
let b1WithKills = 0;
const b1Distribution = new Map<string, number>();

// B2/B3 — the REAL laningLastHits firing population (major + minor).
let firingMajor = 0;
let firingMinor = 0;
let firingEvaluableMajor = 0;
let firingEvaluableMinor = 0;
let firingWithKillsMajor = 0;
let firingWithKillsMinor = 0;
let analyzeErrors = 0;

// B4 — the placebo control, over the SAME firing population as B2/B3.
let placeboEvaluable = 0;
let placeboWithKills = 0;

// Clause 4 — laneCsDiff's non-strength (behind) firing population.
let laneDiffFiring = 0;
let laneDiffEvaluable = 0;
let laneDiffWithKills = 0;

// Clause 5 — descriptive only, never a basis (0082 § Non-goals).
let assistNonNullInWindow = 0;
let assistNamesASubjectInWindow = 0;

const ids = await db.select({ matchId: matches.matchId }).from(matches);
const BATCH = 200;
const batchCount = Math.ceil(ids.length / BATCH);
console.log(
  "# The laning trade-context predicate — measured against 0082's frozen bar\n",
);
console.log(
  "0 vendor calls; reads matches.raw and the benchmarks cache only.\n",
);
console.log(`reading ${ids.length} cached matches in ${batchCount} batches…\n`);

for (let start = 0; start < ids.length; start += BATCH) {
  const batchIds = ids.slice(start, start + BATCH).map((r) => r.matchId);
  const page = await db
    .select({ matchId: matches.matchId, raw: matches.raw })
    .from(matches)
    .where(inArray(matches.matchId, batchIds));

  for (const row of page) {
    let match: Match;
    try {
      match = mapStratzMatch(row.raw);
    } catch {
      mapErrors += 1;
      continue;
    }
    matchesExamined += 1;

    // -- Clause 5, descriptive only: raw `assist`, read off the RAW payload
    // directly (mapStratzMatch drops it at the zod boundary). Interpreted as
    // a heroId — the same shape as its sibling field `attacker` — which is a
    // HYPOTHESIS about an unverified field's shape, stated as one; no clause
    // below rests on it.
    const rawMatch = row.raw as RawMatch;
    const rawByHero = new Map<number, RawDeathEvent[]>();
    for (const rp of rawMatch.players ?? []) {
      if (rp.heroId === undefined || rp.heroId === null) continue;
      rawByHero.set(rp.heroId, rp.stats?.deathEvents ?? []);
    }
    for (const [, events] of rawByHero) {
      for (const de of events) {
        if (de.time > LANING_WINDOW_MAX_SECONDS) continue;
        if (de.assist === null || de.assist === undefined) continue;
        assistNonNullInWindow += 1;
        if (match.players.some((p) => p.heroId === de.assist)) {
          assistNamesASubjectInWindow += 1;
        }
      }
    }

    for (const player of match.players) {
      if (player.role === undefined || !isCoreRole(player.role)) continue;
      if (player.lastHitsAtTen === undefined) continue;

      // -- B1: base rate ------------------------------------------------
      b1Population += 1;
      const kills600 = killsInWindow(
        player,
        match,
        0,
        LANING_WINDOW_MAX_SECONDS,
      );
      if (kills600 !== undefined) {
        b1Evaluable += 1;
        if (kills600 >= 1) b1WithKills += 1;
        const bucket = kills600 >= 4 ? "4+" : String(kills600);
        b1Distribution.set(bucket, (b1Distribution.get(bucket) ?? 0) + 1);
      }

      // -- B2/B3/B4 + clause 4: does the SHIPPED detector actually fire? --
      try {
        const benchmark =
          match.bracket === undefined
            ? undefined
            : await benchmarkFor(player.heroId, match.bracket, player.role);
        const report = analyzeMatch({
          match,
          steamAccountId: player.steamAccountId,
          bracket: match.bracket,
          role: player.role,
          benchmark,
          locale: "uk",
        });

        const lastHits = report.insights.find(
          (i) => i.id === LANING_LAST_HITS_INSIGHT_ID,
        );
        if (lastHits?.severity === "major" || lastHits?.severity === "minor") {
          if (lastHits.severity === "major") firingMajor += 1;
          else firingMinor += 1;
          if (kills600 !== undefined) {
            if (lastHits.severity === "major") firingEvaluableMajor += 1;
            else firingEvaluableMinor += 1;
            if (kills600 >= 1) {
              if (lastHits.severity === "major") firingWithKillsMajor += 1;
              else firingWithKillsMinor += 1;
            }
            // B4 — the placebo, on the SAME firing slot.
            const killsPlacebo = killsInWindow(
              player,
              match,
              PLACEBO_WINDOW_MIN_SECONDS,
              PLACEBO_WINDOW_MAX_SECONDS,
            );
            if (killsPlacebo !== undefined) {
              placeboEvaluable += 1;
              if (killsPlacebo >= 1) placeboWithKills += 1;
            }
          }
        }

        const laneDiff = report.insights.find(
          (i) => i.id === LANE_CS_DIFF_INSIGHT_ID,
        );
        if (laneDiff?.severity === "major" || laneDiff?.severity === "minor") {
          laneDiffFiring += 1;
          if (kills600 !== undefined) {
            laneDiffEvaluable += 1;
            if (kills600 >= 1) laneDiffWithKills += 1;
          }
        }
      } catch {
        analyzeErrors += 1;
      }
    }
  }
  console.log(`  batch ${start / BATCH + 1}/${batchCount}`);
}

// =============================================================================
// 1. Population
// =============================================================================
console.log(`\n## 1. Population\n`);
console.log(
  `**${matchesExamined}** matches examined, 0 vendor calls. ` +
    `**${b1Population}** core-role player-slot(s) carry a \`lastHitsAtTen\` reading.\n`,
);

// =============================================================================
// B1 — base rate
// =============================================================================
console.log("## B1 — base rate\n");
console.log(
  `Evaluable (every other player carries \`deathEvents\`): ` +
    `${b1Evaluable}/${b1Population} (${pct(b1Evaluable, b1Population)}) — ` +
    `${b1Population - b1Evaluable} excluded on a coverage gap, never counted as "no kills".\n`,
);
const b1Rate = b1Evaluable === 0 ? 0 : b1WithKills / b1Evaluable;
console.log(
  `\`laningKills >= 1\`: **${b1WithKills}/${b1Evaluable} (${pct(b1WithKills, b1Evaluable)})**.\n`,
);
console.log("`laningKills` distribution (evaluable population):\n");
console.log("| kills | player-slots |");
console.log("| --- | ---: |");
for (const bucket of ["0", "1", "2", "3", "4+"]) {
  console.log(`| ${bucket} | ${b1Distribution.get(bucket) ?? 0} |`);
}
const b1Verdict =
  b1Rate >= B1_BASE_RATE_CEILING
    ? `FAIL (fires) — ${pct(b1WithKills, b1Evaluable)} >= ${(100 * B1_BASE_RATE_CEILING).toFixed(1)}%`
    : `PASS (does not fire) — ${pct(b1WithKills, b1Evaluable)} < ${(100 * B1_BASE_RATE_CEILING).toFixed(1)}%`;
console.log(`\n**B1 verdict: ${b1Verdict}**\n`);

// =============================================================================
// B2/B3 — usefulness floor and ceiling
// =============================================================================
console.log("## B2/B3 — usefulness floor and ceiling\n");
const firingTotal = firingMajor + firingMinor;
const firingEvaluableTotal = firingEvaluableMajor + firingEvaluableMinor;
const firingWithKillsTotal = firingWithKillsMajor + firingWithKillsMinor;
console.log(
  `\`laningLastHits\` fires major/minor on **${firingTotal}** core-role slots ` +
    `(major ${firingMajor}, minor ${firingMinor}), of which ${firingEvaluableTotal} are evaluable.\n`,
);
console.log("| split | firing (evaluable) | with laningKills >= 1 | rate |");
console.log("| --- | ---: | ---: | ---: |");
console.log(
  `| pooled | ${firingEvaluableTotal} | ${firingWithKillsTotal} | ${pct(firingWithKillsTotal, firingEvaluableTotal)} |`,
);
console.log(
  `| major | ${firingEvaluableMajor} | ${firingWithKillsMajor} | ${pct(firingWithKillsMajor, firingEvaluableMajor)} |`,
);
console.log(
  `| minor | ${firingEvaluableMinor} | ${firingWithKillsMinor} | ${pct(firingWithKillsMinor, firingEvaluableMinor)} |`,
);
const b23Rate =
  firingEvaluableTotal === 0 ? 0 : firingWithKillsTotal / firingEvaluableTotal;
const b2Verdict =
  b23Rate >= B2_USEFULNESS_FLOOR
    ? `PASS — ${pct(firingWithKillsTotal, firingEvaluableTotal)} >= ${(100 * B2_USEFULNESS_FLOOR).toFixed(1)}%`
    : `FAIL — ${pct(firingWithKillsTotal, firingEvaluableTotal)} < ${(100 * B2_USEFULNESS_FLOOR).toFixed(1)}%`;
const b3Verdict =
  b23Rate <= B3_USEFULNESS_CEILING
    ? `PASS — ${pct(firingWithKillsTotal, firingEvaluableTotal)} <= ${(100 * B3_USEFULNESS_CEILING).toFixed(1)}%`
    : `FAIL — ${pct(firingWithKillsTotal, firingEvaluableTotal)} > ${(100 * B3_USEFULNESS_CEILING).toFixed(1)}%`;
console.log(`\n**B2 verdict (floor >= 5.0%): ${b2Verdict}**`);
console.log(`**B3 verdict (ceiling <= 50.0%): ${b3Verdict}**\n`);

// =============================================================================
// B4 — the placebo control
// =============================================================================
console.log("## B4 — the placebo control (600 < timeSeconds <= 1200)\n");
console.log(
  `Same firing population as B2/B3's pooled row: ${placeboEvaluable} evaluable, ` +
    `${placeboWithKills} carry \`laningKills >= 1\` in the placebo window.\n`,
);
const placeboRate =
  placeboEvaluable === 0 ? 0 : placeboWithKills / placeboEvaluable;
console.log(
  `Placebo rate: **${placeboWithKills}/${placeboEvaluable} (${pct(placeboWithKills, placeboEvaluable)})**, ` +
    `vs the laning-window pooled rate of ${pct(firingWithKillsTotal, firingEvaluableTotal)}.\n`,
);
const gapPp = pp(placeboRate, b23Rate);
console.log(
  `Signed difference (placebo − laning, percentage points): **${gapPp >= 0 ? "+" : ""}${gapPp.toFixed(1)} pp**.\n`,
);
const b4Verdict =
  Math.abs(gapPp) <= B4_PLACEBO_MIN_GAP_PP
    ? `FAIL (within ${B4_PLACEBO_MIN_GAP_PP.toFixed(1)} pp) — |${gapPp.toFixed(1)}| <= ${B4_PLACEBO_MIN_GAP_PP.toFixed(1)} pp`
    : `PASS (beyond ${B4_PLACEBO_MIN_GAP_PP.toFixed(1)} pp) — |${gapPp.toFixed(1)}| > ${B4_PLACEBO_MIN_GAP_PP.toFixed(1)} pp`;
console.log(`**B4 verdict: ${b4Verdict}**\n`);

// =============================================================================
// Clause 4 — laneCsDiff coverage
// =============================================================================
console.log("## laneCsDiff coverage — the CLASS check\n");
console.log(
  `\`laneCsDiff\` fires non-strength (behind, major/minor) on **${laneDiffFiring}** ` +
    `core-role slots, of which ${laneDiffEvaluable} are evaluable.\n`,
);
console.log(
  `\`laningKills >= 1\` on those: **${laneDiffWithKills}/${laneDiffEvaluable} (${pct(laneDiffWithKills, laneDiffEvaluable)})** ` +
    `— measured on BOTH detectors rather than assumed to transfer from one.\n`,
);

// =============================================================================
// Clause 5 — descriptive only, never a basis
// =============================================================================
console.log("## Clause 5 — `deathEvents.assist`, descriptive only\n");
console.log(
  `**${assistNonNullInWindow}** deathEvents entries carry a non-null \`assist\` ` +
    `inside the laning window (<= 600 s) corpus-wide; of those, ` +
    `**${assistNamesASubjectInWindow}/${assistNonNullInWindow} (${pct(assistNamesASubjectInWindow, assistNonNullInWindow)})** ` +
    `read as a valid heroId among the match's own ten players under the ` +
    `attacker-shaped-field hypothesis stated in this file's header comment.\n`,
);
console.log(
  assistNamesASubjectInWindow === 0
    ? "**The hypothesis is REFUTED, not merely unconfirmed**: 0 of " +
        `${assistNonNullInWindow} non-null values land on any of the match's ` +
        "own ten heroIds, which is not what a heroId-shaped field would " +
        "produce even under heavy self-selection. `assist` is therefore NOT " +
        "shaped like its sibling `attacker` — its actual encoding (a bitmask? " +
        "a different id space?) is UNDETERMINED, and this probe does not " +
        "guess a second time. This is exactly the kind of `docs/DATA-VERDICTS.md` " +
        "gap the field's absence from that file already predicted.\n"
    : "**The hypothesis is unconfirmed, not verified** — a positive count " +
        "here is not a corpus-scale verdict.\n",
);
console.log(
  "**This number is reported because it costs nothing and backs NOTHING in " +
    "this phase** — `deathEvents.assist` has no `docs/DATA-VERDICTS.md` verdict, " +
    "so no clause above and no branch in Task 3 may rest on it.\n",
);

// =============================================================================
// Overall verdict — the kill rule, applied mechanically
// =============================================================================
console.log("## Overall verdict\n");
const b1Ok = b1Rate < B1_BASE_RATE_CEILING;
const b2Ok = b23Rate >= B2_USEFULNESS_FLOOR;
const b3Ok = b23Rate <= B3_USEFULNESS_CEILING;
const b4Ok = Math.abs(gapPp) > B4_PLACEBO_MIN_GAP_PP;
if (b1Ok && b2Ok && b3Ok && b4Ok) {
  console.log(
    "**All four clauses PASS.** Routing token: `context` — build the trade-context branch on BOTH detectors.",
  );
} else {
  const failed = [
    !b1Ok ? "B1 (base rate)" : undefined,
    !b2Ok ? "B2 (usefulness floor)" : undefined,
    !b3Ok ? "B3 (usefulness ceiling)" : undefined,
    !b4Ok ? "B4 (placebo control)" : undefined,
  ].filter((c): c is string => c !== undefined);
  console.log(
    `**${failed.join(" and ")} FAIL${failed.length === 1 ? "s" : ""}.** ` +
      "Routing token: `withdraw` — apply the 945feda withdrawal shape to BOTH detectors.",
  );
}

console.log(`\n(analyzeMatch threw on ${analyzeErrors} slot(s), skipped.)`);
console.log(
  `(mapStratzMatch threw on ${mapErrors} cached match(es), skipped.)`,
);

await db.$client.end();
