import type { DuelBenchmark, DuelStanding } from "../domain/duelBenchmark";
import type { MatchPlayback } from "../domain/playback";
import type { Bracket } from "../domain/player";
import type { DerivedCreepDeath } from "../domain/replayDerived";
import { lastKnownAt } from "./freezeFrames";
import { LANING_END_SECONDS } from "./phases";
import { regionAt, type LaneRegion } from "./regions";

/**
 * The lane ranged-creep duel (SPEC-0039) — the first finding fed by our own
 * replay parser rather than by a vendor.
 *
 * Every ranged lane creep that dies in a lane is a two-sided event: for one
 * player it is a last hit, for the other it is a deny they did not take. That
 * makes a CLOSED denominator against a named opponent, which is what a
 * bracket average cannot be — and the deny half is material **no vendor can
 * serve**: STRATZ `csEvents` exclude denies entirely (measured, SPEC-0037 §F)
 * and name the unit only as an opaque `npcId`.
 *
 * **The banality warning this ships with, stated rather than discovered
 * later:** the last-hit half correlates with the cs@10 gap at r = 0.801 over
 * 732 corpus core duels — it largely restates a tier-1 number the reports
 * have carried since v1a. The deny half is looser (r = 0.540). The founder
 * took both halves in one finding (2026-08-06) knowing this, so the copy
 * carries the obligation: it must say what cs@10 cannot — the contested
 * denominator, the denies, and where the player stood.
 */

/** Valve's own keys for the two ranged lane creeps, read off the combat log.
 * Not `npcId`: that int is decoded only for the ids §F admitted, and a name
 * the log already spells is not a place to introduce a lookup. */
const RANGED_CREEP_UNITS = new Set([
  "npc_dota_creep_goodguys_ranged",
  "npc_dota_creep_badguys_ranged",
]);

/**
 * Below this many contested ranged creeps the duel is not evidence — a lane
 * that barely happened cannot show who won it.
 *
 * Category 3 (SPEC-0039 pre-flight, `probe:lane-duel` over 149 parsed
 * matches): 12 is the p10 of contested creeps per core duel (p25 = 14,
 * p50 = 17), and it judges 658 of 732 duels. Dropping it to 8 judges 728 and
 * moves the trigger's fire rate by 0.8 points (21.4% against 22.2%) — it buys
 * almost nothing and admits duels where one creep swings the gap by two.
 */
export const DUEL_MIN_CONTESTED = 12;

/**
 * How far behind on ranged last hits counts as having lost that half.
 *
 * Category 3 (same run): the union trigger fires on **22.2%** of the 658
 * judged core duels at −6, against **38.3%** at −4 — more than a third of all
 * core laners, and the looser the gap the more it is simply the cs@10 gap
 * wearing a new name (r = 0.801). At −5 it is 26.3%.
 */
export const DUEL_LOST_GAP = -6;

/**
 * Fewer deny chances than this and the rate is noise — at 8 chances one creep
 * moves the rate by 12 points, at 4 it moves it by 25.
 *
 * Category 3 (same run, judged core duels): 8 leaves 608 of 658 duels
 * answerable on this half and fires the union on **22.2%**, where 4 leaves
 * all 658 answerable but fires on **23.9%** — that extra 1.7 points is bought
 * entirely from duels a single deny would have flipped. 12 is the opposite
 * error: it halves the answerable set to 330 and drops the union to 17.6%,
 * silencing the half on lanes that plainly had enough chances to judge.
 */
export const DUEL_MIN_DENY_CHANCES = 8;

/**
 * The deny rate at or below which the player lost that half.
 *
 * Category 3: corpus deny rate is p25 = 10%, p50 = 20%, and 14.1% of core
 * duels deny NOTHING with ≥8 chances. 0.05 fires the union on **22.2%**,
 * where 0.10 fires it on **32.1%** — and at 0.10 the deny half alone accounts
 * for 111 of those 211 fires, i.e. the finding becomes "your deny rate is
 * below average", which is a percentile and not a lesson. A literal 0% was
 * rejected for the opposite reason: it is brittle, since one deny in twenty
 * chances would flip it, and that is not a different behaviour.
 */
export const DUEL_LOST_DENY_RATE = 0.05;

/**
 * Fewest duels a bracket pair may carry and still enter the shipped table
 * (SPEC-0040 / ADR-0017).
 *
 * Not a trigger threshold, so it does not owe a fire rate — it is a
 * statistical-hygiene floor of the kind
 * `.claude/rules/analysis-quality.md` already imposes on period windows
 * ("≥15 games; always surface sample sizes"). A quartile is the statistic
 * being shipped, and below ~100 samples a single duel can move p25 by a whole
 * creep, which is the size of the effect the detector is trying to judge. A
 * pair under this stays ABSENT and its players fall back to the constants,
 * which is a worse comparison but an honest one.
 */
export const DUEL_MIN_SAMPLE = 100;

export interface LaneCreepDuelInput {
  /** The parser's combat-log stream for this match. */
  creepDeaths: readonly DerivedCreepDeath[];
  /** Hero positions from the SAME parse — the only thing that can place a
   * combat-log event, whose own `location_x/y` are 0.0 on current builds. */
  playback: MatchPlayback;
  viewerHeroId: number;
  opponentHeroId: number;
  /** The corridor both of them are assigned to. */
  lane: LaneRegion;
  /**
   * This player's bracket-pair distribution (SPEC-0040 / ADR-0017), when the
   * corpus carries enough duels for it. Present ⇒ the verdict is a COMPARISON
   * against players at their own rank right now, which is the category the
   * analysis rules prefer because it does not rot across patches. Absent ⇒ the
   * calibrated constants below, which is a worse reference and an honest one.
   */
  benchmark?: DuelBenchmark;
  /** The pair the benchmark belongs to — carried so the copy can name it. */
  benchmarkBracket?: Bracket;
}

/** The duel, measured. Judgement (severity, copy) belongs to the detector. */
export interface LaneCreepDuel {
  /** Ranged creeps in this lane that either player last-hit. */
  contested: number;
  viewerLastHits: number;
  opponentLastHits: number;
  /** `viewerLastHits − opponentLastHits`; negative means behind. */
  gap: number;
  /** Ranged creeps of the VIEWER's own team a hero killed here — each one was
   * either the viewer's deny or the opponent's last hit. */
  denyChances: number;
  viewerDenies: number;
  /** `viewerDenies / denyChances`, or undefined below the minimum. */
  denyRate?: number;
  /**
   * Of the opponent's ranged last hits here, how many the viewer was standing
   * in this lane for — the mechanism that separates «you were there and did
   * not take it» from «you were not there».
   */
  stoodThere: number;
  /** How many of them the viewer could be placed for at all. `stoodThere` is
   * a share of THIS, never of `opponentLastHits`: an event with no sample is
   * unknown, never "was away". */
  located: number;
  /** Match-clock seconds of the opponent's ranged last hits, ascending. */
  opponentTimes: number[];
  lostOnLastHits: boolean;
  lostOnDenies: boolean;
  /**
   * What the verdict was measured against. Absent means the calibrated
   * constants — and that difference is user-visible, because copy that claims
   * a bracket comparison it did not make is the exact failure ADR-0017's
   * sample-size rule exists to prevent.
   */
  reference?: {
    bracket: Bracket;
    sampleSize: number;
    /**
     * How deep in the pool's tail the player sits (SPEC-0040, amended
     * 2026-08-08). The copy reports THIS rather than "judged at your rank":
     * the bar is −7 in all four bracket pairs, so naming the bracket as a
     * STANDARD claimed a rank-specific number the measurement denies. Naming
     * it as the POOL a standing was measured in is the true version.
     *
     * `"twentieth"` only when the deeper bar is genuinely a different number —
     * the deny half's p05 and p10 are both 0.0000 in every pair, so on that
     * half there is nothing finer to say and it stays `"tenth"`.
     */
    standing: DuelStanding;
  };
}

/**
 * Which band a firing half lands in.
 *
 * `deeper` is only honoured when it differs from `bar`: equal bars mean the
 * distribution has no resolution left there, and reporting "worse than
 * nineteen in twenty" off a bar identical to the tenth would be precision the
 * sample does not contain.
 */
function standingOf(
  value: number,
  bar: number,
  deeper: number | undefined,
): DuelStanding {
  if (deeper === undefined || deeper === bar) return "tenth";
  return value <= deeper ? "twentieth" : "tenth";
}

/**
 * Measures the duel, or returns undefined when it cannot be judged: no creep
 * stream, no positions to place events with, or too few contested creeps.
 *
 * The caller is responsible for the population: **core viewers only**. A
 * support paired against an enemy core is two populations, not a duel —
 * measured, the median support takes 6.7% of the pair's ranged last hits
 * against a core's 50.0% — and comparing them is the objection SPEC-0009 §E
 * already raised against role-blind benchmarks.
 */
export function findLaneCreepDuel(
  input: LaneCreepDuelInput,
): LaneCreepDuel | undefined {
  const positionsOf = new Map(
    input.playback.players.map((player) => [player.heroId, player.positions]),
  );
  const viewerPositions = positionsOf.get(input.viewerHeroId);
  const opponentPositions = positionsOf.get(input.opponentHeroId);
  if (viewerPositions === undefined || opponentPositions === undefined) {
    return undefined;
  }

  let viewerLastHits = 0;
  let opponentLastHits = 0;
  let viewerDenies = 0;
  let stoodThere = 0;
  let located = 0;
  const opponentTimes: number[] = [];

  for (const death of input.creepDeaths) {
    if (
      !RANGED_CREEP_UNITS.has(death.target) ||
      death.timeSeconds > LANING_END_SECONDS
    ) {
      continue;
    }
    const byViewer = death.attackerHeroId === input.viewerHeroId;
    const byOpponent = death.attackerHeroId === input.opponentHeroId;
    if (!byViewer && !byOpponent) continue;
    // An event the hero did not personally make cannot be placed on the map —
    // the killer was a unit they own and the hero was somewhere else — and a
    // lane-scoped duel may not admit an event it cannot locate.
    if (death.attackerUnit !== undefined) continue;

    const killerAt = lastKnownAt(
      byViewer ? viewerPositions : opponentPositions,
      death.timeSeconds,
    );
    if (killerAt === undefined) continue;
    if (regionAt(killerAt.x, killerAt.y) !== input.lane) continue;

    if (byViewer) {
      if (death.isDeny) viewerDenies += 1;
      else viewerLastHits += 1;
      continue;
    }
    // The opponent's own denies belong to THEIR duel, not this one: they are
    // creeps of the opponent's team, which the viewer was never going to
    // last-hit.
    if (death.isDeny) continue;
    opponentLastHits += 1;
    opponentTimes.push(death.timeSeconds);
    const viewerAt = lastKnownAt(viewerPositions, death.timeSeconds);
    if (viewerAt === undefined) continue;
    located += 1;
    if (regionAt(viewerAt.x, viewerAt.y) === input.lane) stoodThere += 1;
  }

  const contested = viewerLastHits + opponentLastHits;
  if (contested < DUEL_MIN_CONTESTED) return undefined;

  const denyChances = viewerDenies + opponentLastHits;
  const denyRate =
    denyChances >= DUEL_MIN_DENY_CHANCES
      ? viewerDenies / denyChances
      : undefined;
  const gap = viewerLastHits - opponentLastHits;

  // The bracket wins where it exists; the constants are the fallback, named
  // as one. A fallback ladder is «category 3 in disguise»
  // (`.claude/rules/analysis-quality.md`), so it keeps its own calibration
  // above rather than passing for a neutral default.
  //
  // **p10, and the choice was swept like any other threshold** (SPEC-0040,
  // `pnpm duel:benchmarks` over 504 parsed matches and 2,464 judged core
  // duels): p10 fires on **19.9%**, p25 on **35.3%** — more than a third of
  // all core laners, the same objection that rejected the looser constants.
  // 19.6% also sits just under the 22.2% the constants produce, so adopting a
  // bracket reference tightened the finding slightly rather than loosening it.
  //
  // Both halves read the SAME percentile on purpose: a rule that said "p10 on
  // last hits, p25 on denies" would be two calibrations wearing one name.
  const bench = input.benchmark;
  const gapFromBench = bench !== undefined;
  const denyFromBench = bench?.denyRateP10 !== undefined;
  const gapBar = bench === undefined ? DUEL_LOST_GAP : bench.gapP10;
  const denyBar =
    bench?.denyRateP10 === undefined ? DUEL_LOST_DENY_RATE : bench.denyRateP10;

  const lostOnLastHits = gap <= gapBar;
  const lostOnDenies = denyRate !== undefined && denyRate <= denyBar;

  // The reference is attached only when the bracket supplied the bar for
  // EVERY half that actually fired. The halves fall back independently — a
  // pair can carry a gap percentile and no deny one — so without this a
  // verdict reached on a plain constant could still be rendered as «judged
  // against Legend+Ancient, 702 duels at your rank». That is the precise
  // failure this file's own comment says the copy must never commit, and it
  // is latent rather than theoretical: it appears the first time a pair ships
  // with too few deny-answerable duels.
  const referenceApplies =
    bench !== undefined &&
    input.benchmarkBracket !== undefined &&
    (lostOnLastHits || lostOnDenies) &&
    (!lostOnLastHits || gapFromBench) &&
    (!lostOnDenies || denyFromBench);

  return {
    contested,
    viewerLastHits,
    opponentLastHits,
    gap,
    denyChances,
    viewerDenies,
    ...(denyRate === undefined ? {} : { denyRate }),
    stoodThere,
    located,
    opponentTimes: opponentTimes.sort((a, b) => a - b),
    lostOnLastHits,
    lostOnDenies,
    ...(referenceApplies
      ? {
          reference: {
            bracket: input.benchmarkBracket!,
            sampleSize: bench!.sampleSize,
            // The WORSE of the firing halves, so a player deep in the tail on
            // either one is described by that one. Both halves are computed
            // rather than only the first, because "lost on last hits" and
            // "lost on denies" are different failures and the deeper of them
            // is the one worth stating.
            standing:
              (lostOnLastHits &&
                standingOf(gap, bench!.gapP10, bench!.gapP05) ===
                  "twentieth") ||
              (lostOnDenies &&
                denyRate !== undefined &&
                bench!.denyRateP10 !== undefined &&
                standingOf(
                  denyRate,
                  bench!.denyRateP10,
                  bench!.denyRateP05,
                ) === "twentieth")
                ? "twentieth"
                : "tenth",
          },
        }
      : {}),
  };
}
