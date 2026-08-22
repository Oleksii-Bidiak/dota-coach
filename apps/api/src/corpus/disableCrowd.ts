import { regionAt, type PositionSample } from "@dotacoach/core";

/**
 * SPEC-0057 §B/§D — how many ENEMIES were with the victim when they died, and
 * the verdict rule that reading is allowed to produce.
 *
 * The question this answers is the debt SPEC-0049 wrote down about its own
 * 9.6% tail: «5–10 s of disable just means a big teamfight» was never
 * measured. A chain of control from three heroes measures the enemy team's
 * coordination and the draft's disable weight, not the victim's mistake — so a
 * detector on the uncontrolled tail would blame players for being focused,
 * which is the confidently-wrong counterfactual `analysis-quality.md` exists
 * to prevent.
 *
 * Pure. Every number below is either shipped vocabulary (`regionAt`), a
 * property of our own parser (the sampling period), or a threshold
 * pre-registered in the spec before the data existed.
 */

/**
 * A hero's position at a moment, WITH the sample's own timestamp.
 *
 * The timestamp is the point. `lastKnownAt` answers «where was this hero last
 * seen», whose documented semantics are «a gap means the hero stood still» —
 * true for a live hero and false across a death. Our parser emits one sample
 * per ALIVE hero per second, so a hero killed three minutes ago still has a
 * last-known position, at the spot they died. Reading that as «co-present»
 * would count corpses as attackers.
 */
export interface FreshSample {
  timeSeconds: number;
  x: number;
  y: number;
}

/**
 * How old a sample may be and still describe where a hero IS.
 *
 * **Not a calibrated threshold** — it is our parser's own emission period: the
 * extractor emits one line per ALIVE hero per whole second of match clock
 * (`services/replay-parser/internal/parse/positions.go`, `maybeEmit`). At 1 Hz
 * a living hero always has a sample inside the last second, so a sample older
 * than this means the hero is dead or unrecorded.
 */
export const SAMPLE_MAX_AGE_SECONDS = 1;

/**
 * The proximity radius of the model SPEC-0030 measured and **REJECTED** for
 * gifted-space: «≥2 enemies within 16 units» fired on the laning ASSIGNMENT
 * (57.7% of its windows) and never fired on the split-push it was built for,
 * because the answer to a push arrives in the LANE and not within 16 units of
 * the pusher.
 *
 * It is here as a sensitivity column only, and it never votes: §D is decided
 * on the region measure. Kept anyway because a crowd reading that flips
 * between the two models is worth seeing.
 */
export const PROXIMITY_RADIUS_UNITS = 16;

/**
 * The row at or before `at`, if it is fresh enough to describe the present.
 *
 * Binary search: every per-second stream is ascending by its mapper's
 * contract, this runs a handful of times per death across a corpus of ~17,000
 * deaths, and building a per-second track per hero would allocate millions of
 * entries to answer questions at a few thousand instants.
 *
 * Generic over the row because Phase 1.1 added two more streams on the SAME
 * cadence — hero resources and possession — and `SAMPLE_MAX_AGE_SECONDS` is a
 * property of the parser's emission period, not of positions. One staleness
 * rule, one search; a second copy is how two callers end up disagreeing about
 * what «fresh» means at a boundary.
 */
export function lastRowAtOrBefore<T extends { timeSeconds: number }>(
  rows: readonly T[] | undefined,
  at: number,
  maxAgeSeconds = SAMPLE_MAX_AGE_SECONDS,
): T | undefined {
  if (rows === undefined || rows.length === 0) return undefined;
  let low = 0;
  let high = rows.length - 1;
  let found: T | undefined;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const row = rows[mid]!;
    if (row.timeSeconds <= at) {
      found = row;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (found === undefined || at - found.timeSeconds > maxAgeSeconds) {
    return undefined;
  }
  return found;
}

/**
 * The position sample at or before `at`, if it is fresh enough to describe the
 * present — `lastRowAtOrBefore` narrowed to the three fields a position
 * consumer may read.
 */
export function freshSampleAt(
  positions: readonly PositionSample[] | undefined,
  at: number,
  maxAgeSeconds = SAMPLE_MAX_AGE_SECONDS,
): FreshSample | undefined {
  const found = lastRowAtOrBefore(positions, at, maxAgeSeconds);
  if (found === undefined) return undefined;
  return { timeSeconds: found.timeSeconds, x: found.x, y: found.y };
}

/**
 * Where a hero was at `at`, **only if they were still alive there**.
 *
 * Freshness alone is not the alive test, and the gap is exactly the shape this
 * spec interrogates. Samples land on whole seconds, so a hero killed at 99.6 s
 * keeps a sample at 99.0 s: a victim dying at 99.9 s would see it 0.9 s old,
 * inside the window, and count a corpse as an enemy standing on them. That is
 * a multi-kill teamfight — the population the confound is about — so the error
 * would have been concentrated precisely where it does the most damage.
 * (Caught in review, 2026-08-13, before the number reached a walkthrough.)
 *
 * The killer of the ambiguity is already banked: the hero-death stream names
 * every death of every hero. A hero is dead at `at` when they died AFTER their
 * last sample and BEFORE `at`. Deaths at exactly `at` do not disqualify anyone
 * — that is how the victim keeps their own position, and an enemy who traded
 * simultaneously was standing there when it happened.
 *
 * This is `spaceProbe.buildTrack`'s dead-mask (dead from each death until the
 * first sample after it), stated as a predicate instead of an array.
 */
export function livingSampleAt(
  positions: readonly PositionSample[] | undefined,
  deathTimes: readonly number[] | undefined,
  at: number,
  maxAgeSeconds = SAMPLE_MAX_AGE_SECONDS,
): FreshSample | undefined {
  const sample = freshSampleAt(positions, at, maxAgeSeconds);
  if (sample === undefined) return undefined;
  const diedSinceSample = (deathTimes ?? []).some(
    (death) => death > sample.timeSeconds && death < at,
  );
  return diedSinceSample ? undefined : sample;
}

/**
 * §B primary — enemies whose sample at death time falls in the SAME `regionAt`
 * region as the victim.
 *
 * This reuses the shipped region vocabulary and introduces no new threshold:
 * the analysis-quality category-3 obligation is paid by construction, because
 * there is nothing here to calibrate.
 */
export const coPresentByRegion = (
  victim: FreshSample,
  enemies: readonly FreshSample[],
): number => {
  const home = regionAt(victim.x, victim.y);
  return enemies.filter((enemy) => regionAt(enemy.x, enemy.y) === home).length;
};

/** §B sensitivity — the REJECTED proximity model, never the primary. */
export const coPresentByRadius = (
  victim: FreshSample,
  enemies: readonly FreshSample[],
  radius = PROXIMITY_RADIUS_UNITS,
): number =>
  enemies.filter(
    (enemy) => Math.hypot(enemy.x - victim.x, enemy.y - victim.y) <= radius,
  ).length;

/**
 * The tail SPEC-0049 found and SPEC-0057 interrogates: union disable seconds in
 * the final 10 s of a death.
 *
 * **The comparison is strict, and that is not a rounding preference.**
 * SPEC-0049's published 9.6% is the population of its `5–10 s` BUCKET, and its
 * bucket edges are inclusive upper bounds — a death carrying exactly 5.000 s
 * sits in `2–5 s` there. SPEC-0057's prose says «≥5 s» and means those same
 * rows, so the tail is defined by the bucket's own edge; anything else would
 * reprint a different 142 and break the control the spec gates on.
 */
export const TAIL_MIN_SECONDS = 5;

/** Bucket edges are compared with this in `deathStateProbe`; the tail inherits
 * it so the two populations are identical rather than nearly so. */
const BUCKET_EPSILON = 1e-6;

export const isTailDeath = (unionSeconds: number): boolean =>
  unionSeconds > TAIL_MIN_SECONDS + BUCKET_EPSILON;

/** §B's reporting buckets, exactly as the spec names them. */
export const CROWD_BUCKETS = ["0–1", "2", "3+"] as const;

export type CrowdBucket = (typeof CROWD_BUCKETS)[number];

export const crowdBucketOf = (coPresent: number): CrowdBucket =>
  coPresent <= 1 ? "0–1" : coPresent === 2 ? "2" : "3+";

/**
 * §D's pre-registered decision rules, fixed in the spec **before the numbers
 * existed** — the kill-rule discipline of SPEC-0045 §C.
 *
 * They are constants in code rather than a paragraph in a report so that the
 * verdict is computed rather than argued, and so a later reader can see that
 * nothing was moved to reach it.
 */
export const TEAMFIGHT_MIN_THREE_PLUS_SHARE = 0.7;
export const TEAMFIGHT_MAX_SOLO_SHARE = 0.15;
export const SOLO_CATCH_MIN_SOLO_SHARE = 0.3;

export type CrowdVerdict = "teamfight" | "solo-catch" | "neither";

/**
 * Which of §D's three outcomes the tail's crowd distribution produces.
 *
 * - `teamfight` (i) — ≥70% of tail deaths in the `3+` bucket AND the `0–1`
 *   bucket under 15%: the tail measures enemy coordination, and no detector
 *   may ever be built from this framing.
 * - `solo-catch` (ii) — ≥30% of tail deaths in the `0–1` bucket: «пійманий
 *   соло під повний ланцюг» exists as a population and a FOLLOW-UP spec may
 *   design a teaching source. This spec still ships nothing.
 * - `neither` (iii) — the middle ground, recorded as «не розділилось»,
 *   named and numbered, not massaged toward either side.
 *
 * The two positive rules cannot both fire: one needs the solo share below
 * 15%, the other at or above 30%.
 */
export function verdictOf(shares: {
  threePlusShare: number;
  soloShare: number;
}): CrowdVerdict {
  if (
    shares.threePlusShare >= TEAMFIGHT_MIN_THREE_PLUS_SHARE &&
    shares.soloShare < TEAMFIGHT_MAX_SOLO_SHARE
  ) {
    return "teamfight";
  }
  if (shares.soloShare >= SOLO_CATCH_MIN_SOLO_SHARE) return "solo-catch";
  return "neither";
}

/** One population's crowd distribution — tail or non-tail, one measure. */
export interface CrowdDistribution {
  counts: Record<CrowdBucket, number>;
  /** Deaths in the distribution. The three buckets sum to exactly this. */
  total: number;
  /** Union disable-seconds of every death, per bucket — §B's second half. */
  disabledSeconds: Record<CrowdBucket, number[]>;
}

export const emptyCrowdDistribution = (): CrowdDistribution => ({
  counts: { "0–1": 0, "2": 0, "3+": 0 },
  total: 0,
  disabledSeconds: { "0–1": [], "2": [], "3+": [] },
});

export function recordCrowd(
  distribution: CrowdDistribution,
  coPresent: number,
  disabledSeconds: number,
): void {
  const bucket = crowdBucketOf(coPresent);
  distribution.counts[bucket] += 1;
  distribution.total += 1;
  distribution.disabledSeconds[bucket].push(disabledSeconds);
}

/** Bucket shares of a distribution; `0` shares on an empty population, which
 * `verdictOf` then reads as (iii) — an empty tail decides nothing. */
export const sharesOf = (
  distribution: CrowdDistribution,
): { threePlusShare: number; soloShare: number } =>
  distribution.total === 0
    ? { threePlusShare: 0, soloShare: 0 }
    : {
        threePlusShare: distribution.counts["3+"] / distribution.total,
        soloShare: distribution.counts["0–1"] / distribution.total,
      };
