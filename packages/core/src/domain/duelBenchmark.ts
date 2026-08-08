/**
 * The shape of one bracket pair's lane-duel distribution (SPEC-0040,
 * ADR-0017).
 *
 * Hand-written and separate from `duelBenchmarkTable.ts`, which is GENERATED.
 * The interface used to live inside the generator's template literal as well
 * as in the emitted file, so it existed twice in source and had to be edited
 * in both places — while the generator's copy was the one nobody reads.
 *
 * **Percentiles, never a mean.** The last-hit gap is zero-sum within a match —
 * both sides of every pair are in the pool — so its mean is 0 by construction
 * and says nothing about anybody.
 */
export interface DuelBenchmark {
  /**
   * The trigger's bar. A player at or below it lost that half of the duel.
   *
   * Measured across all four admitted pairs it is −7 in every one, which is a
   * finding rather than a coincidence: the duel's tail does not move with
   * rank. The comparison still earns its keep by not rotting when a patch
   * moves the game (ADR-0014) — but the copy must not imply a rank-specific
   * standard, which is why it reports a STANDING and not "at your rank"
   * (SPEC-0040, amended 2026-08-08).
   */
  gapP10: number;
  /**
   * The deeper band, and the only reason the standing can vary at all: the
   * trigger fires at p10, so every insight that fires is in the bottom tenth
   * by definition, and a number that never changes is not a position.
   *
   * p05 is 15–43 duels per pair at today's sample sizes — thin but real. p02
   * would be 6–17 and is refused for the same reason `DUEL_MIN_SAMPLE = 100`
   * exists.
   */
  gapP05: number;
  gapP25: number;
  gapP50: number;
  /** Absent when too few duels in this pair reached the deny-chance minimum. */
  denyRateP10?: number;
  denyRateP05?: number;
  denyRateP25?: number;
  denyRateP50?: number;
  /**
   * Duels behind these numbers — shipped, because a comparison without its
   * sample size is not one (ADR-0017).
   */
  sampleSize: number;
}

/**
 * How deep in the pool's tail a player sits. Reported instead of a bar the
 * player passed or failed.
 *
 * Two bands and no more, because two is what the sample supports. The words
 * the player sees are "worse than nine in ten" / "worse than nineteen in
 * twenty" — never "percentile", which the target reader asked the meaning of
 * (founder, 2026-08-08). A term the copy has to teach is a term it cannot use.
 */
export type DuelStanding = "tenth" | "twentieth";
